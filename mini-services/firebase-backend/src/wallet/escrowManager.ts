/**
 * ANBAY Servicios — Escrow Manager (Cloud Functions)
 *
 * Gestiona el flujo de pagos con escrow:
 * 1. createEscrow: Retiene el pago del cliente al aceptar una cotización
 * 2. releaseEscrow: Libera el pago al técnico al escanear el QR
 *
 * Todas las operaciones usan Firestore Transactions para garantizar
 * atomicidad y consistencia.
 */

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { COLLECTIONS } from '../types';
import type { EscrowDocument } from '../types';

const REGION = 'southamerica-east1';

/**
 * Callable: Crear escrow al aceptar una cotización.
 *
 * Flujo:
 *   1. Verificar que la bid existe y está PENDING
 *   2. Verificar saldo del cliente
 *   3. Transaction: debitar wallet cliente + crear escrow + marcar bid ACCEPTED
 *   4. Generar QR code único
 */
export const createEscrow = functions.https.onCall(
  { region: REGION },
  async (request) => {
    const { clientId, requestId, bidId, amount } = request.data;

    if (!clientId || !requestId || !bidId || !amount) {
      throw new functions.https.HttpsError('invalid-argument', 'Faltan parámetros obligatorios.');
    }

    const db = admin.firestore();

    // Verify bid exists and is PENDING
    const bidRef = db
      .collection(COLLECTIONS.REQUESTS)
      .doc(requestId)
      .collection('bids')
      .doc(bidId);
    const bidDoc = await bidRef.get();
    if (!bidDoc.exists) {
      throw new functions.https.HttpsError('not-found', 'Cotización no encontrada.');
    }

    const bidData = bidDoc.data();
    if (bidData.status !== 'PENDING') {
      throw new functions.https.HttpsError('failed-precondition', 'La cotización ya fue procesada.');
    }

    // Get client wallet
    const walletRef = db.collection(COLLECTIONS.USERS).doc(clientId).collection('wallet').doc('main');
    const walletDoc = await walletRef.get();
    if (!walletDoc.exists) {
      throw new functions.https.HttpsError('not-found', 'Billetera no encontrada.');
    }

    const walletData = walletDoc.data();
    if (walletData.balance < amount) {
      throw new functions.https.HttpsError('failed-precondition', 'Saldo insuficiente.');
    }

    // Atomic transaction
    return db.runTransaction(async (transaction) => {
      // Re-read wallet inside transaction
      const walletTx = await transaction.get(walletRef);
      const wallet = walletTx.data()!;

      if (wallet.balance < amount) {
        throw new functions.https.HttpsError('failed-precondition', 'Saldo insuficiente (race condition).');
      }

      const newBalance = wallet.balance - amount;
      const escrowId = db.collection(COLLECTIONS.ESCROWS).doc().id;
      const qrCode = generateQRCode(escrowId);
      const now = admin.firestore.FieldValue.serverTimestamp();

      // 1. Debit client wallet
      transaction.update(walletRef, {
        balance: newBalance,
        totalSpent: wallet.totalSpent + amount,
        updatedAt: now,
      });

      // 2. Create wallet transaction
      const txRef = walletRef.collection('transactions').doc();
      transaction.set(txRef, {
        id: txRef.id,
        walletId: 'main',
        type: 'ESCROW_HOLD',
        operation: 'DEBIT',
        amount: amount,
        description: `Escrow: Solicitud ${requestId}`,
        referenceId: requestId,
        escrowId: escrowId,
        balanceAfter: newBalance,
        createdAt: now,
      });

      // 3. Create escrow document
      const escrowRef = db.collection(COLLECTIONS.ESCROWS).doc(escrowId);
      transaction.set(escrowRef, {
        id: escrowId,
        requestId,
        clientId,
        freelancerId: bidData.freelancerId,
        bidId,
        amount,
        status: 'HELD',
        qrCode,
        createdAt: now,
      } as EscrowDocument);

      // 4. Mark bid as ACCEPTED
      transaction.update(bidRef, { status: 'ACCEPTED' });

      // 5. Update request
      transaction.update(db.collection(COLLECTIONS.REQUESTS).doc(requestId), {
        status: 'AWARDED',
        awardedBidId: bidId,
        updatedAt: now,
      });

      // 6. Reject other pending bids
      const otherBids = await db
        .collection(COLLECTIONS.REQUESTS)
        .doc(requestId)
        .collection('bids')
        .where('status', '==', 'PENDING')
        .get();

      for (const otherBid of otherBids.docs) {
        if (otherBid.id !== bidId) {
          transaction.update(otherBid.ref, { status: 'REJECTED' });
        }
      }

      return {
        success: true,
        data: {
          escrowId,
          qrCode,
          amount,
          newBalance,
        },
      };
    });
  }
);

/**
 * Callable: Liberar escrow al escanear el QR.
 *
 * Este es el trigger principal del flujo de pago.
 * Cuando el técnico escanea el QR válido, se mueve el dinero
 * del escrow a la billetera del profesional.
 *
 * @param qrCode - Código QR escaneado por el técnico
 * @param freelancerId - ID del técnico que escanea
 */
export const releaseEscrow = functions.https.onCall(
  { region: REGION },
  async (request) => {
    const { qrCode, freelancerId } = request.data;

    if (!qrCode || !freelancerId) {
      throw new functions.https.HttpsError('invalid-argument', 'qrCode y freelancerId son obligatorios.');
    }

    const db = admin.firestore();

    // Find escrow by QR code
    const escrowSnapshot = await db
      .collection(COLLECTIONS.ESCROWS)
      .where('qrCode', '==', qrCode)
      .where('status', '==', 'HELD')
      .limit(1)
      .get();

    if (escrowSnapshot.empty) {
      throw new functions.https.HttpsError('not-found', 'Escrow no encontrado o ya liberado.');
    }

    const escrowDoc = escrowSnapshot.docs[0];
    const escrowData = escrowDoc.data();

    // Verify the freelancer matches
    if (escrowData.freelancerId !== freelancerId) {
      throw new functions.https.HttpsError('permission-denied', 'Este QR no corresponde a tu perfil.');
    }

    const escrowId = escrowDoc.id;
    const { amount, clientId, requestId, bidId } = escrowData;

    // Get freelancer wallet
    const fWalletRef = db
      .collection(COLLECTIONS.USERS)
      .doc(freelancerId)
      .collection('wallet')
      .doc('main');

    // Atomic transaction: release escrow
    return db.runTransaction(async (transaction) => {
      // Re-read escrow (prevent double-release)
      const escrowTx = await transaction.get(escrowDoc.ref);
      if (escrowTx.data()!.status !== 'HELD') {
        throw new functions.https.HttpsError('failed-precondition', 'Escrow ya fue liberado.');
      }

      // Re-read freelancer wallet
      const fWalletTx = await transaction.get(fWalletRef);
      if (!fWalletTx.exists) {
        throw new functions.https.HttpsError('not-found', 'Billetera del profesional no encontrada.');
      }

      const fWallet = fWalletTx.data()!;
      const newFreelancerBalance = fWallet.balance + amount;
      const now = admin.firestore.FieldValue.serverTimestamp();

      // 1. Credit freelancer wallet
      transaction.update(fWalletRef, {
        balance: newFreelancerBalance,
        totalEarned: fWallet.totalEarned + amount,
        updatedAt: now,
      });

      // 2. Create freelancer transaction
      const fTxRef = fWalletRef.collection('transactions').doc();
      transaction.set(fTxRef, {
        id: fTxRef.id,
        walletId: 'main',
        type: 'ESCROW_RELEASE',
        operation: 'CREDIT',
        amount,
        description: `Pago recibido: Solicitud ${requestId}`,
        referenceId: requestId,
        escrowId,
        balanceAfter: newFreelancerBalance,
        createdAt: now,
      });

      // 3. Mark escrow as RELEASED
      transaction.update(escrowDoc.ref, {
        status: 'RELEASED',
        releasedAt: now,
      });

      // 4. Update request status
      transaction.update(db.collection(COLLECTIONS.REQUESTS).doc(requestId), {
        status: 'COMPLETED',
        completedAt: now,
        updatedAt: now,
      });

      // 5. Create system chat message
      const chatRooms = await db
        .collection(COLLECTIONS.REQUESTS)
        .doc(requestId)
        .collection('chat')
        .limit(1)
        .get();

      if (!chatRooms.empty) {
        const roomId = chatRooms.docs[0].id;
        const msgRef = db
          .collection(COLLECTIONS.REQUESTS)
          .doc(requestId)
          .collection('chat')
          .doc(roomId)
          .collection('messages')
          .doc();

        transaction.set(msgRef, {
          id: msgRef.id,
          roomId,
          senderId: 'system',
          senderName: 'ANBAY',
          content: `✅ Pago de $${amount.toLocaleString('es-CO')} liberado exitosamente al profesional.`,
          messageType: 'SYSTEM',
          isRead: false,
          createdAt: now,
        });
      }

      return {
        success: true,
        data: {
          escrowId,
          amount,
          newFreelancerBalance,
        },
      };
    });
  }
);

/**
 * Genera un código QR único y verificable.
 * Formato: ANBAY-{escrowId}-{timestampHash}
 */
function generateQRCode(escrowId: string): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `ANBAY-${escrowId}-${timestamp}${random}`.toUpperCase();
}
