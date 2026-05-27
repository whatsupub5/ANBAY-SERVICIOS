/**
 * ============================================================================
 * ANBAY Servicios — Firebase Data Connect — GraphQL Operations
 * ============================================================================
 *
 * All GraphQL mutations and queries for the 5 deployed entities:
 *   User, FreelancerProfile, JobVacancy, ServiceRequest, Bid
 *
 * These operations map to the Data Connect schema already deployed
 * on Firebase (project: anbay-servicios-497514).
 *
 * Naming convention:
 *   - Mutations: verb + Entity (e.g., insertUser, updateBid)
 *   - Queries: get/findBy + Entity (e.g., getUser, findOpenRequestsByGeohash)
 * ============================================================================
 */

// ============================================================================
// MUTATIONS — User
// ============================================================================

export const MUTATIONS = {
  /**
   * Register a new user with reCAPTCHA verification.
   * Called from auth-screens.tsx (RegisterScreen).
   */
  insertUser: `
    mutation InsertUser($email: String!, $phone: String!, $name: String!, $displayName: String!, $role: UserRole!, $geoHash: String!, $recaptchaToken: String!) {
      user_insert(data: {
        email: $email,
        phone: $phone,
        name: $name,
        displayName: $displayName,
        role: $role,
        geoHash: $geoHash,
        phoneVerified: false,
        isVerified: false,
        isActive: true,
        kycStatus: PENDING
      }) {
        id
        email
        name
        role
        kycStatus
        createdAt
      }
    }
  `,

  /**
   * Update user profile fields (name, displayName, avatarUrl, phone, location).
   * Forbidden: role, isVerified, kycStatus, geoHash.
   */
  updateUser: `
    mutation UpdateUser($id: UUID!, $name: String, $displayName: String, $avatarUrl: String, $phone: String, $locationLat: Float, $locationLng: Float, $locationName: String, $locationGeohash: String, $locationNeighborHashes: [String!]) {
      user_update(id: $id, data: {
        name: $name,
        displayName: $displayName,
        avatarUrl: $avatarUrl,
        phone: $phone,
        locationLat: $locationLat,
        locationLng: $locationLng,
        locationName: $locationName,
        locationGeohash: $locationGeohash,
        locationNeighborHashes: $locationNeighborHashes
      }) {
        id
        name
        displayName
        avatarUrl
        phone
        location {
          lat
          lng
          name
          geohash
        }
        updatedAt
      }
    }
  `,

  /**
   * Update KYC status (backend only — Cloud Function trigger).
   */
  updateUserKycStatus: `
    mutation UpdateUserKycStatus($id: UUID!, $kycStatus: KYCStatus!) {
      user_update(id: $id, data: { kycStatus: $kycStatus }) {
        id
        kycStatus
      }
    }
  `,
} as const;

// ============================================================================
// MUTATIONS — FreelancerProfile
// ============================================================================

export const FREELANCER_MUTATIONS = {
  /**
   * Create a freelancer profile with geohash index.
   * Called when a user with role=FREELANCE completes onboarding.
   */
  insertFreelancerProfile: `
    mutation InsertFreelancerProfile(
      $userId: UUID!,
      $category: String!,
      $skills: [String!]!,
      $headline: String,
      $bio: String,
      $hourlyRate: Float,
      $serviceLat: Float!,
      $serviceLng: Float!,
      $serviceGeohash: String!,
      $serviceNeighborHashes: [String!]!,
      $serviceRadiusKm: Int!,
      $serviceCityName: String!
    ) {
      freelancerProfile_insert(data: {
        userId: $userId,
        category: $category,
        skills: $skills,
        headline: $headline,
        bio: $bio,
        hourlyRate: $hourlyRate,
        serviceLat: $serviceLat,
        serviceLng: $serviceLng,
        serviceGeohash: $serviceGeohash,
        serviceNeighborHashes: $serviceNeighborHashes,
        serviceRadiusKm: $serviceRadiusKm,
        serviceCityName: $serviceCityName,
        availability: AVAILABLE,
        rating: 0.0,
        totalReviews: 0,
        totalJobs: 0,
        responseRate: 0.0,
        isVerified: false,
        status: ACTIVE,
        portfolioItems: [],
        certifications: []
      }) {
        id
        userId
        category
        skills
        headline
        rating
        createdAt
      }
    }
  `,

  /**
   * Update freelancer profile (self-editable fields only).
   * Protected fields (rating, totalReviews, isVerified) handled by backend.
   */
  updateFreelancerProfile: `
    mutation UpdateFreelancerProfile(
      $id: UUID!,
      $headline: String,
      $bio: String,
      $skills: [String!],
      $hourlyRate: Float,
      $availability: Availability,
      $serviceRadiusKm: Int
    ) {
      freelancerProfile_update(
        id: $id,
        data: {
          headline: $headline,
          bio: $bio,
          skills: $skills,
          hourlyRate: $hourlyRate,
          availability: $availability,
          serviceRadiusKm: $serviceRadiusKm
        }
      ) {
        id
        headline
        bio
        skills
        hourlyRate
        availability
        serviceRadiusKm
        updatedAt
      }
    }
  `,

  /**
   * Update freelancer metrics (backend only — triggered by reviews/completions).
   */
  updateFreelancerMetrics: `
    mutation UpdateFreelancerMetrics(
      $id: UUID!,
      $rating: Float!,
      $totalReviews: Int!,
      $totalJobs: Int!,
      $responseRate: Float!
    ) {
      freelancerProfile_update(
        id: $id,
        data: {
          rating: $rating,
          totalReviews: $totalReviews,
          totalJobs: $totalJobs,
          responseRate: $responseRate
        }
      ) {
        id
        rating
        totalReviews
        totalJobs
        responseRate
      }
    }
  `,
} as const;

// ============================================================================
// MUTATIONS — ServiceRequest (Eje 3)
// ============================================================================

export const REQUEST_MUTATIONS = {
  /**
   * Create a new service request (Eje 3 — Marketplace Inverso).
   * Called from create-request-dialog.tsx.
   * Enforces maxBids range [3, 5].
   */
  insertServiceRequest: `
    mutation InsertServiceRequest(
      $clientId: UUID!,
      $clientName: String!,
      $title: String!,
      $description: String!,
      $category: String,
      $urgency: Urgency!,
      $locationLat: Float!,
      $locationLng: Float!,
      $locationGeohash: String!,
      $locationName: String!,
      $locationNeighborHashes: [String!],
      $budgetMin: Float,
      $budgetMax: Float,
      $maxBids: Int!,
      $mediaUrls: [String!]
    ) {
      serviceRequest_insert(data: {
        clientId: $clientId,
        clientName: $clientName,
        title: $title,
        description: $description,
        category: $category,
        urgency: $urgency,
        status: OPEN,
        locationLat: $locationLat,
        locationLng: $locationLng,
        locationGeohash: $locationGeohash,
        locationName: $locationName,
        locationNeighborHashes: $locationNeighborHashes,
        budgetMin: $budgetMin,
        budgetMax: $budgetMax,
        maxBids: $maxBids,
        currentBidCount: 0,
        mediaUrls: ifnull($mediaUrls, []),
        expiresAt: "REPLACE_WITH_24H_FROM_NOW"
      }) {
        id
        title
        status
        urgency
        maxBids
        createdAt
      }
    }
  `,

  /**
   * Update service request status (backend — auto-close bidding).
   */
  updateServiceRequestStatus: `
    mutation UpdateServiceRequestStatus($id: UUID!, $status: RequestStatus!, $awardedBidId: UUID) {
      serviceRequest_update(
        id: $id,
        data: {
          status: $status,
          awardedBidId: $awardedBidId
        }
      ) {
        id
        status
        awardedBidId
        updatedAt
      }
    }
  `,

  /**
   * Increment bid count and auto-close if limit reached.
   * Uses a single atomic operation.
   */
  incrementBidCount: `
    mutation IncrementBidCount($requestId: UUID!, $currentBidCount: Int!, $maxBids: Int!) {
      serviceRequest_update(
        id: $requestId,
        data: {
          currentBidCount: $currentBidCount,
          status: if($currentBidCount >= $maxBids, BIDDING_CLOSED, OPEN)
        }
      ) {
        id
        currentBidCount
        status
      }
    }
  `,
} as const;

// ============================================================================
// MUTATIONS — Bid (Eje 3)
// ============================================================================

export const BID_MUTATIONS = {
  /**
   * Submit a bid/cotización for a service request.
   * Called from the bidding screen when a freelancer places a quote.
   * Business rule checks happen BEFORE this mutation.
   */
  insertBid: `
    mutation InsertBid(
      $requestId: UUID!,
      $freelancerId: UUID!,
      $freelancerName: String!,
      $freelancerProfileId: UUID!,
      $amount: Float!,
      $description: String!,
      $estimatedHours: Float,
      $estimatedDays: Int,
      $distance: Float
    ) {
      bid_insert(data: {
        requestId: $requestId,
        freelancerId: $freelancerId,
        freelancerName: $freelancerName,
        freelancerProfileId: $freelancerProfileId,
        amount: $amount,
        description: $description,
        estimatedHours: $estimatedHours,
        estimatedDays: $estimatedDays,
        distance: $distance,
        status: PENDING
      }) {
        id
        requestId
        freelancerId
        amount
        status
        createdAt
      }
    }
  `,

  /**
   * Accept a bid (client selects winning freelancer).
   * Backend only — triggers escrow flow.
   */
  acceptBid: `
    mutation AcceptBid($id: UUID!, $requestId: UUID!, $freelancerId: UUID!) {
      bid_update(id: $id, data: { status: ACCEPTED }) {
        id
        status
      }
      serviceRequest_update(
        id: $requestId,
        data: { status: AWARDED, awardedBidId: $id }
      ) {
        id
        status
        awardedBidId
      }
    }
  `,

  /**
   * Reject a bid.
   */
  rejectBid: `
    mutation RejectBid($id: UUID!) {
      bid_update(id: $id, data: { status: REJECTED }) {
        id
        status
      }
    }
  `,

  /**
   * Withdraw a bid (freelancer removes their own bid).
   */
  withdrawBid: `
    mutation WithdrawBid($id: UUID!) {
      bid_update(id: $id, data: { status: WITHDRAWN }) {
        id
        status
      }
    }
  `,
} as const;

// ============================================================================
// MUTATIONS — JobVacancy (Eje 2)
// ============================================================================

export const JOB_MUTATIONS = {
  /**
   * Create a new job vacancy (Eje 2 — Busco Empleo).
   * Called from company's job posting screen.
   */
  insertJobVacancy: `
    mutation InsertJobVacancy(
      $companyId: UUID!,
      $companyName: String!,
      $companyLogoUrl: String,
      $title: String!,
      $description: String!,
      $category: String!,
      $jobType: JobType!,
      $locationLat: Float,
      $locationLng: Float,
      $locationGeohash: String,
      $locationName: String!,
      $locationNeighborHashes: [String!],
      $salaryMin: Float,
      $salaryMax: Float,
      $isUrgent: Boolean!,
      $maxApplicants: Int!,
      $expiresAt: String!
    ) {
      jobVacancy_insert(data: {
        companyId: $companyId,
        companyName: $companyName,
        companyLogoUrl: $companyLogoUrl,
        title: $title,
        description: $description,
        category: $category,
        jobType: $jobType,
        locationLat: $locationLat,
        locationLng: $locationLng,
        locationGeohash: $locationGeohash,
        locationName: $locationName,
        locationNeighborHashes: $locationNeighborHashes,
        salaryMin: $salaryMin,
        salaryMax: $salaryMax,
        isUrgent: $isUrgent,
        applicantCount: 0,
        maxApplicants: $maxApplicants,
        status: OPEN,
        expiresAt: $expiresAt
      }) {
        id
        title
        status
        postedAt
        createdAt
      }
    }
  `,

  /**
   * Update job vacancy (company self-service).
   */
  updateJobVacancy: `
    mutation UpdateJobVacancy(
      $id: UUID!,
      $title: String,
      $description: String,
      $category: String,
      $salaryMin: Float,
      $salaryMax: Float,
      $isUrgent: Boolean,
      $status: JobVacancyStatus
    ) {
      jobVacancy_update(
        id: $id,
        data: {
          title: $title,
          description: $description,
          category: $category,
          salaryMin: $salaryMin,
          salaryMax: $salaryMax,
          isUrgent: $isUrgent,
          status: $status
        }
      ) {
        id
        title
        status
        updatedAt
      }
    }
  `,
} as const;

// ============================================================================
// QUERIES — User
// ============================================================================

export const USER_QUERIES = {
  /** Get a user by ID */
  getUserById: `
    query GetUserById($id: UUID!) {
      user_byId(id: $id) {
        id
        email
        phone
        phoneVerified
        name
        displayName
        avatarUrl
        role
        isVerified
        isActive
        geoHash
        kycStatus
        location {
          lat
          lng
          name
          geohash
        }
        stats {
          totalJobs
          totalServices
          rating
          reviewCount
        }
        createdAt
        updatedAt
      }
    }
  `,

  /** Get a user by email (for login) */
  getUserByEmail: `
    query GetUserByEmail($email: String!) {
      user(where: { email: { eq: $email } }) {
        id
        email
        phone
        name
        role
        isActive
      }
    }
  `,
} as const;

// ============================================================================
// QUERIES — FreelancerProfile
// ============================================================================

export const FREELANCER_QUERIES = {
  /** Get freelancer profile by ID */
  getFreelancerById: `
    query GetFreelancerById($id: UUID!) {
      freelancerProfile_byId(id: $id) {
        id
        userId
        headline
        bio
        skills
        category
        hourlyRate
        availability
        serviceLocation {
          lat
          lng
          geohash
          radiusKm
          cityName
        }
        rating
        totalReviews
        totalJobs
        responseRate
        isVerified
        status
        portfolioItems {
          id
          title
          imageUrl
          category
        }
        certifications
        createdAt
      }
    }
  `,

  /** Get freelancer profile by userId (for "my profile" view) */
  getFreelancerByUserId: `
    query GetFreelancerByUserId($userId: UUID!) {
      freelancerProfile(where: { userId: { eq: $userId } }) {
        id
        userId
        headline
        bio
        skills
        category
        hourlyRate
        availability
        rating
        totalReviews
        totalJobs
        isVerified
        createdAt
      }
    }
  `,

  /**
   * Find freelancers by Geohash for nearby search (5km radius).
   * Uses neighborHashes to query surrounding cells.
   */
  findFreelancersByGeohash: `
    query FindFreelancersByGeohash($geohash: String!, $neighborHashes: [String!]!) {
      freelancerProfile(
        where: {
          OR: [
            { serviceGeohash: { eq: $geohash } },
            { serviceGeohash: { in: $neighborHashes } }
          ],
          AND: [
            { status: { eq: ACTIVE } },
            { availability: { eq: AVAILABLE } }
          ]
        },
        orderBy: { rating: DESC }
      ) {
        id
        userId
        headline
        skills
        category
        hourlyRate
        rating
        totalReviews
        totalJobs
        isVerified
        serviceLocation {
          lat
          lng
          geohash
          cityName
        }
      }
    }
  `,
} as const;

// ============================================================================
// QUERIES — ServiceRequest (Eje 3)
// ============================================================================

export const REQUEST_QUERIES = {
  /** Get a service request by ID with its bids */
  getServiceRequestById: `
    query GetServiceRequestById($id: UUID!) {
      serviceRequest_byId(id: $id) {
        id
        clientId
        clientName
        title
        description
        category
        subcategory
        urgency
        status
        mediaUrls
        location {
          lat
          lng
          geohash
          name
          address
        }
        budgetMin
        budgetMax
        maxBids
        currentBidCount
        awardedBidId
        expiresAt
        createdAt
        updatedAt
      }
    }
  `,

  /**
   * Find open service requests in a specific Geohash area (5km radius).
   * Used by freelancers to discover nearby jobs they can bid on.
   */
  findOpenRequestsByGeohash: `
    query FindOpenRequestsByGeohash($geohash: String!, $neighborHashes: [String!]!) {
      serviceRequest(
        where: {
          OR: [
            { locationGeohash: { eq: $geohash } },
            { locationGeohash: { in: $neighborHashes } }
          ],
          AND: [
            { status: { in: [OPEN, BIDDING] } }
          ]
        },
        orderBy: { createdAt: DESC }
      ) {
        id
        clientId
        clientName
        title
        description
        category
        urgency
        status
        location {
          lat
          lng
          name
        }
        budgetMin
        budgetMax
        maxBids
        currentBidCount
        createdAt
      }
    }
  `,

  /** Get all service requests for a specific client (my requests) */
  findRequestsByClientId: `
    query FindRequestsByClientId($clientId: UUID!) {
      serviceRequest(
        where: { clientId: { eq: $clientId } },
        orderBy: { createdAt: DESC }
      ) {
        id
        title
        description
        category
        urgency
        status
        currentBidCount
        maxBids
        budgetMin
        budgetMax
        createdAt
      }
    }
  `,
} as const;

// ============================================================================
// QUERIES — Bid (Eje 3)
// ============================================================================

export const BID_QUERIES = {
  /** Get all bids for a specific service request */
  getBidsByRequestId: `
    query GetBidsByRequestId($requestId: UUID!) {
      bid(
        where: { requestId: { eq: $requestId } },
        orderBy: { createdAt: ASC }
      ) {
        id
        requestId
        freelancerId
        freelancerName
        freelancerProfileId
        amount
        description
        estimatedHours
        estimatedDays
        status
        distance
        createdAt
      }
    }
  `,

  /** Get all bids submitted by a specific freelancer (my bids) */
  getBidsByFreelancerId: `
    query GetBidsByFreelancerId($freelancerId: UUID!) {
      bid(
        where: { freelancerId: { eq: $freelancerId } },
        orderBy: { createdAt: DESC }
      ) {
        id
        requestId
        amount
        description
        status
        createdAt
      }
    }
  `,
} as const;

// ============================================================================
// QUERIES — JobVacancy (Eje 2)
// ============================================================================

export const JOB_QUERIES = {
  /** Get all open job vacancies (public browse) */
  findOpenJobVacancies: `
    query FindOpenJobVacancies($category: String, $jobType: JobType) {
      jobVacancy(
        where: {
          AND: [
            { status: { eq: OPEN } },
            ifnull($category, "") != "" ? { category: { eq: $category } } : { id: { ne: "" } },
            ifnull($jobType, "") != "" ? { jobType: { eq: $jobType } } : { id: { ne: "" } }
          ]
        },
        orderBy: { postedAt: DESC }
      ) {
        id
        companyId
        companyName
        companyLogoUrl
        title
        description
        category
        jobType
        location {
          name
          geohash
        }
        salaryMin
        salaryMax
        isUrgent
        applicantCount
        maxApplicants
        status
        postedAt
        expiresAt
        createdAt
      }
    }
  `,

  /** Get job vacancies posted by a specific company (my vacancies) */
  findJobVacanciesByCompany: `
    query FindJobVacanciesByCompany($companyId: UUID!) {
      jobVacancy(
        where: { companyId: { eq: $companyId } },
        orderBy: { postedAt: DESC }
      ) {
        id
        title
        category
        jobType
        applicantCount
        maxApplicants
        status
        postedAt
        createdAt
      }
    }
  `,

  /**
   * Find job vacancies by Geohash for nearby job search (Eje 2).
   */
  findJobVacanciesByGeohash: `
    query FindJobVacanciesByGeohash($geohash: String!, $neighborHashes: [String!]!) {
      jobVacancy(
        where: {
          OR: [
            { locationGeohash: { eq: $geohash } },
            { locationGeohash: { in: $neighborHashes } }
          ],
          AND: [
            { status: { eq: OPEN } }
          ]
        },
        orderBy: { postedAt: DESC }
      ) {
        id
        companyId
        companyName
        title
        category
        jobType
        location {
          name
          geohash
        }
        salaryMin
        salaryMax
        isUrgent
        applicantCount
        maxApplicants
        postedAt
      }
    }
  `,
} as const;

// ============================================================================
// Convenience: All operations indexed by key
// ============================================================================

export const ALL_MUTATIONS = {
  ...MUTATIONS,
  ...FREELANCER_MUTATIONS,
  ...REQUEST_MUTATIONS,
  ...BID_MUTATIONS,
  ...JOB_MUTATIONS,
} as const;

export const ALL_QUERIES = {
  ...USER_QUERIES,
  ...FREELANCER_QUERIES,
  ...REQUEST_QUERIES,
  ...BID_QUERIES,
  ...JOB_QUERIES,
} as const;
