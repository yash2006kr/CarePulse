export type UserRole = 'patient' | 'staff' | 'admin'

export interface AuthUser {
  id: string
  userCode: string
  role: UserRole
  name: string
  email: string
  title: string
  departmentId: string
  avatarInitials: string
  linkedPatientId?: string | null
  isDemo: boolean
}

export type PatientVerificationStatus = 'pending_verification' | 'verified' | 'rejected'

export interface Patient {
  id: string
  patientCode: string
  fullName: string
  email: string
  age: number | null
  dateOfBirth?: string | null
  gender: 'Male' | 'Female' | 'Other' | 'Prefer not to say'
  bloodGroup: string
  phone: string
  admissionStatus: 'outpatient' | 'admitted' | 'observation' | 'discharged'
  verificationStatus?: PatientVerificationStatus
  verifiedAt?: string | null
  verifiedBy?: string | null
  assignedDoctorId: string | null
  assignedDoctorName?: string | null
  departmentId: string | null
  departmentName?: string | null
  roomId: string | null
  roomNumber?: string | null
  floor?: string | null
  bedNumber: string | null
  monitoringStatus: 'normal' | 'attention' | 'critical'
  baselineNote: string
  createdAt?: string
  isDemo?: boolean
}

export interface Staff {
  id: string
  staffCode: string
  fullName: string
  email: string
  roleTitle: string
  specialization: string
  departmentId: string
  shift: 'Morning' | 'Evening' | 'Night'
  availability: 'available' | 'in_consultation' | 'on_rounds' | 'off_duty'
  isDemo?: boolean
}

export interface Department {
  id: string
  code: string
  name: string
  floor: string
  headDoctorName: string
  activeDoctors: number
  totalBeds: number
  occupiedBeds: number
  avgWaitMinutes: number
  status: 'normal' | 'busy' | 'critical'
  isDemo?: boolean
}

export interface Appointment {
  id: string
  appointmentCode: string
  patientId: string
  patientName: string
  doctorId: string
  doctorName: string
  departmentId: string
  departmentName: string
  roomNumber: string
  scheduledAt: string
  timeSlot: string
  reason: string
  type: 'in_person' | 'follow_up' | 'consultation'
  status: 'scheduled' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled'
  isDemo?: boolean
}

export interface Room {
  id: string
  roomNumber: string
  floor: string
  wing: string
  departmentId: string
  roomType: 'ward' | 'icu' | 'consultation' | 'emergency' | 'diagnostics'
  capacity: number
  occupiedBeds: number
  status: 'available' | 'occupied' | 'maintenance' | 'reserved'
  isDemo?: boolean
}

export interface Alert {
  id: string
  title: string
  description: string
  category: 'respiratory' | 'crowd' | 'sos' | 'evacuation' | 'system'
  severity: 'info' | 'warning' | 'critical'
  status: 'active' | 'acknowledged' | 'resolved'
  location: string
  patientId: string | null
  targetRoles: UserRole[]
  timestamp: string
  isDemo?: boolean
}

export interface SensorReading {
  id: string
  patientId: string
  deviceId?: string
  respiratoryRate?: number | null
  spo2Percent?: number | null
  heartRateBpm?: number | null
  temperatureC?: number | null
  status?: 'normal' | 'warning' | 'critical' | 'placeholder'
  recordedAt: string
  isDemo?: boolean
}

export interface CrowdZone {
  id: string
  zoneCode: string
  name: string
  floor: string
  currentCount: number
  maxCapacity: number
  densityLevel: 'low' | 'moderate' | 'high' | 'congested'
  cameraFeedStatus: 'planned' | 'standby' | 'active'
  isDemo?: boolean
}

export interface EvacuationScenario {
  id: string
  name: string
  hazardType: 'fire' | 'smoke' | 'structural' | 'drill'
  affectedZone: string
  floor: string
  blockedExits: string[]
  recommendedExits: string[]
  estimatedClearTimeSec: number | null
  status: 'blueprint' | 'ready' | 'active'
  isDemo?: boolean
}

export interface ActivityItem {
  id: string
  actor: string
  role: UserRole
  action: string
  timestamp: string
  category: string
}

export interface PatientDashboardPayload {
  isDemo: boolean
  patient: Patient
  assignedDoctor: Staff | null
  department: Department | null
  room: Room | null
  appointments: Appointment[]
  monitoringOverview: {
    status: 'normal' | 'attention' | 'critical'
    sensorState: string
    note: string
  }
  notifications: Alert[]
}

export interface StaffDashboardPayload {
  isDemo: boolean
  staffMember: Staff
  appointmentsToday: Appointment[]
  patients: Patient[]
  alerts: Alert[]
  activeAlertCount: number
  respiratoryAlertCount?: number
  crowdZones: CrowdZone[]
  recentActivity: ActivityItem[]
}

export interface AdminDashboardPayload {
  isDemo: boolean
  kpis: {
    totalPatients: number
    availableDoctors: number
    appointmentsToday: number
    occupancyPercent: number
    occupiedBeds: number
    totalBeds: number
    activeAlertsCount: number
  }
  departments: Department[]
  crowdZones: CrowdZone[]
  alerts: Alert[]
  recentActivity: ActivityItem[]
  evacuationScenarios: EvacuationScenario[]
}

export type FutureModuleSlug =
  | 'respiratory-monitoring'
  | 'crowd-management'
  | '3d-appointments'
  | 'emergency-evacuation'

// ---------- Part 2: Smart Respiratory Distress Alert System Types ----------

export type RespiratoryParameterType = 'spo2' | 'heart_rate' | 'respiratory_rate' | 'pef'
export type MonitoringPriority = 'normal' | 'attention' | 'high_priority'
export type SimulationScenario = 'normal' | 'concerning_trend' | 'patient_sos' | 'reset'

export interface MonitoringRules {
  profileName: string
  isDemoProfile: boolean
  spo2AttentionBelow: number
  spo2HighPriorityBelow: number
  hrAttentionAbove: number
  hrHighPriorityAbove: number
  hrAttentionBelow: number
  rrAttentionAbove: number
  rrHighPriorityAbove: number
  pefDropPercentAttention: number
  staleReadingMinutes: number
}

export interface AssignedRoomInfo {
  roomId: string | null
  roomNumber: string
  floor: string
  wing: string
  bedNumber: string | null
}

export interface PatientMonitoringProfile {
  id?: string
  patientId: string
  patientCode: string
  patientName: string
  departmentId: string
  departmentName: string
  assignedRoom: AssignedRoomInfo
  monitoringStatus: MonitoringPriority
  configuredMonitoringRules: MonitoringRules
  referenceValues: {
    pefBaselineLpm: number | null
    notes: string
    configuredBy: string
  }
  simulationActive: boolean
  activeScenario: 'normal' | 'concerning_trend' | 'patient_sos'
}

export interface RespiratoryReading {
  id: string
  patientId: string
  parameterType: RespiratoryParameterType
  value: number
  unit: string
  source: string
  recordedAt: string
  simulated: boolean
}

export interface PatientSymptomReport {
  id: string
  patientId: string
  symptoms: string[]
  reportedSeverity: 'mild' | 'moderate' | 'severe'
  notes: string
  isSos: boolean
  reportedAt: string
  status: 'submitted' | 'reviewed' | 'resolved'
}

export interface AlertResponseNote {
  author: string
  role: string
  note: string
  createdAt: string
}

export interface RespiratoryAlert {
  id: string
  patientId: string
  patientCode: string
  patientName: string
  departmentName: string
  roomId: string | null
  roomNumber: string
  floor: string
  alertType: 'sensor_rule' | 'symptom_report' | 'sos_request' | 'stale_reading'
  priority: MonitoringPriority
  triggeringReason: string
  triggerParameter: string
  recordedValue: string
  configuredRule: string
  relatedReadingIds: string[]
  createdAt: string
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  status: 'active' | 'acknowledged' | 'reviewed'
  responseNotes: AlertResponseNote[]
}

export interface MonitoredPatientSummary extends PatientMonitoringProfile {
  latestReadings: Record<RespiratoryParameterType, RespiratoryReading | null>
  mostRecentAt: string | null
  ageMinutes: number | null
  isMissingOrStale: boolean
  activeAlertCount: number
  simulation: {
    running: boolean
    scenario: string
    tickCount: number
  }
}

export interface StaffRespiratoryRosterResponse {
  isDemo: boolean
  overview: {
    totalMonitored: number
    attentionRequired: number
    highPriorityAlerts: number
    missingOrStaleCount: number
  }
  patients: MonitoredPatientSummary[]
}

export interface PatientMonitoringDetailResponse {
  isDemo: boolean
  profile: PatientMonitoringProfile
  latestReadings: Record<RespiratoryParameterType, RespiratoryReading | null>
  mostRecentAt: string | null
  ageMinutes: number | null
  isMissingOrStale: boolean
  history: Record<RespiratoryParameterType, RespiratoryReading[]>
  symptoms: PatientSymptomReport[]
  alerts: RespiratoryAlert[]
  simulation: {
    running: boolean
    scenario: string
    tickCount: number
  }
}

export interface AdminRespiratoryOverviewResponse {
  isDemo: boolean
  enrolledPatients: number
  activeAlertsCount: number
  statusDistribution: {
    active: number
    acknowledged: number
    reviewed: number
  }
  departmentOverview: {
    departmentId: string
    departmentName: string
    enrolledPatients: number
    attentionCount: number
    highPriorityCount: number
  }[]
  recentAlertActivity: {
    id: string
    patientCode: string
    departmentName: string
    roomNumber: string
    alertType: string
    priority: MonitoringPriority
    status: string
    createdAt: string
    acknowledgedBy: string | null
  }[]
  profilesSummary: {
    patientId: string
    patientCode: string
    departmentName: string
    roomNumber: string
    configuredMonitoringRules: MonitoringRules
    referenceValues: {
      pefBaselineLpm: number | null
      notes: string
      configuredBy: string
    }
  }[]
}

// ---------- Part 3: AI-Powered Crowd Detection & Congestion Management ----------

export type CameraSourceType = 'demo_video' | 'webcam' | 'simulated' | 'rtsp_planned'
export type CameraConnectionStatus = 'online' | 'processing' | 'offline' | 'planned' | 'error'
export type CrowdStatusLevel = 'low' | 'medium' | 'high'

export interface RegionPoint {
  x: number
  y: number
}

export interface CameraSource {
  id?: string
  cameraId: string
  cameraName: string
  departmentId: string
  departmentName: string
  floor: string
  sourceType: CameraSourceType
  connectionStatus: CameraConnectionStatus
  zoneIds: string[]
  rtspUrlPlaceholder?: string
  lastUpdatedAt?: string | null
  lastError?: string | null
}

export interface CrowdZoneDetail {
  id?: string
  zoneId: string
  zoneName: string
  department: string
  departmentId: string
  floor: string
  cameraId: string | null
  regionCoordinates: RegionPoint[]
  capacity: number
  warningThreshold: number
  highThreshold: number
  resolutionThreshold: number
  currentOccupancy: number
  occupancyRatio: number
  crowdStatus: CrowdStatusLevel
  isSimulated: boolean
  lastUpdatedAt: string
  schematicBox?: { x: number; y: number; w: number; h: number }
  threeDAnchor?: { x: number; y: number; z: number }
}

export interface CrowdSnapshot {
  id?: string
  zoneId: string
  cameraId: string | null
  peopleCount: number
  capacity: number
  occupancyRatio: number
  crowdStatus: CrowdStatusLevel
  recordedAt: string
  sourceType: string
  simulated: boolean
}

export interface CrowdAlert {
  id: string
  zoneId: string
  zoneName: string
  department: string
  floor: string
  cameraId: string | null
  alertType: 'approaching_capacity' | 'congestion'
  priority: 'medium' | 'high' | 'resolved'
  peopleCount: number
  capacity: number
  occupancyRatio: number
  crowdStatus: CrowdStatusLevel
  triggeringReason: string
  status: 'active' | 'acknowledged' | 'reviewed' | 'resolved'
  createdAt: string
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  resolvedAt?: string | null
  responseNotes: AlertResponseNote[]
}

export interface CrowdRecommendation {
  id: string
  zoneId: string
  zoneName: string
  floor: string
  severity: CrowdStatusLevel
  suggestedAction: string
  alternativeZone: string
  reason: string
}

export interface CrowdOccupancyResponse {
  overview: {
    activeCameras: number
    totalZones: number
    totalPeopleDetected: number
    highCongestionZones: number
    activeAlerts: number
  }
  zones: CrowdZoneDetail[]
  cameras: CameraSource[]
  departmentBreakdown: {
    department: string
    people: number
    capacity: number
    zones: number
  }[]
  statusDistribution: {
    low: number
    medium: number
    high: number
  }
}

// ---------- Part 4: 3D Hospital Digital Twin, Appointments & Indoor Navigation ----------

export type HospitalRoomType =
  | 'entrance'
  | 'reception'
  | 'emergency'
  | 'opd'
  | 'consultation'
  | 'ward'
  | 'icu'
  | 'operation_theatre'
  | 'pharmacy'
  | 'laboratory'
  | 'radiology'
  | 'waiting'
  | 'restroom'
  | 'staircase'
  | 'elevator'
  | 'exit'

export interface HospitalFloor {
  floorId: string
  floorName: string
  floorNumber: number
  elevationY: number
  footprint: { width: number; depth: number }
  layoutConfiguration?: {
    mainCorridorZ: number
    crossCorridorXs: number[]
    landmarks: string[]
  }
}

export interface HospitalDepartment {
  departmentId: string
  departmentName: string
  floorId: string
  floorNumber: number
  colorHex: string
  description: string
}

export interface HospitalRoom3D {
  roomId: string
  roomNumber: string
  roomName: string
  floorId: string
  floorNumber: number
  departmentId: string
  departmentName: string
  roomType: HospitalRoomType
  availabilityStatus: 'available' | 'occupied' | 'reserved' | 'maintenance'
  coordinates3D: { x: number; y: number; z: number; w: number; d: number; h: number }
  navNodeId: string
  crowdZoneId?: string | null
  doctors?: DoctorProfile[]
}

export interface DoctorProfile {
  doctorId: string
  name: string
  specialisation: string
  departmentId: string
  departmentName: string
  assignedRoomId: string
  assignedRoomNumber: string
  floorId: string
  avatarInitials: string
  experienceYears: number
  bio: string
  availabilitySchedule: {
    days: string[]
    slots: string[]
  }
  isAvailable: boolean
  isDemo?: boolean
}

export interface HospitalAppointment {
  appointmentId: string
  patientId: string
  patientName: string
  doctorId: string
  doctorName: string
  departmentId: string
  departmentName: string
  roomId: string
  roomNumber: string
  floorId: string
  floorName: string
  appointmentDate: string
  startTime: string
  endTime: string
  reason: string
  status: 'scheduled' | 'checked_in' | 'in_progress' | 'completed' | 'cancelled'
  navNodeId?: string | null
  isDemo?: boolean
}

export interface NavigationNode {
  nodeId: string
  floorId: string
  floorNumber: number
  label: string
  nodeType: string
  coordinates: { x: number; y: number; z: number }
  crowdZoneId?: string | null
  connections: {
    targetNodeId: string
    distance: number
    edgeKind: 'corridor' | 'door' | 'stair' | 'elevator'
    accessible: boolean
  }[]
}

export interface RouteStep {
  stepNumber: number
  instruction: string
  floorNumber: number
  edgeKind: string
  distanceMeters: number
}

export interface CalculatedPath {
  nodes: NavigationNode[]
  edges: { targetNodeId: string; distance: number; edgeKind: string; accessible: boolean }[]
  distanceMeters: number
  directions: RouteStep[]
  label: string
  usesElevator: boolean
  usesStairs: boolean
}

export interface IndoorRouteResponse {
  fromNodeId: string
  toNodeId: string
  accessible: boolean
  crowdAware: boolean
  crowdNote: string
  congestedZonesEncountered: { zoneName: string; crowdStatus: string; occupancy: string }[]
  normalRoute: CalculatedPath
  alternativeRoute: CalculatedPath | null
}

export interface VisitorShareSummary {
  shareId: string
  tokenHashPrefix: string
  patientDisplayLabel: string
  roomNumber: string
  roomName: string
  floorName: string
  expiresAt: string
  revokedAt: string | null
  isActive: boolean
  latestCheckpoint: {
    checkpointLabel: string
    lastKnownLocation: string
    recordedAt: string
  } | null
  visitorSharingStatus: string
}

export interface PublicVisitorPassPayload {
  hospitalName: string
  authorizedPassLabel: string
  room: {
    roomId: string
    roomNumber: string
    roomName: string
    departmentName: string
    floorId: string
    floorName: string
    navNodeId: string
    coordinates3D: { x: number; y: number; z: number; w: number; d: number; h: number }
  }
  expiresAt: string
  allowCheckpoints: boolean
  latestCheckpoint: {
    checkpointLabel: string
    lastKnownLocation: string
    recordedAt: string
    sharingStatus: 'active' | 'paused'
  } | null
  route: IndoorRouteResponse
  layout: {
    floors: HospitalFloor[]
    rooms: HospitalRoom3D[]
    nodes: NavigationNode[]
  }
}

// ---------- Part 5: 3D Hospital Emergency Fire Evacuation Simulator ----------
export type OccupantCategory =
  | 'mobile_patient'
  | 'wheelchair_user'
  | 'bedridden_patient'
  | 'icu_patient'
  | 'visitor'
  | 'staff'

export type OccupantMovementStatus =
  | 'awaiting_evacuation'
  | 'assistance_required'
  | 'evacuating'
  | 'reached_safe_exit'
  | 'awaiting_staff_coordination'

export interface HospitalEvacuationScenario {
  scenarioId: string
  scenarioName: string
  incidentType: 'pharmacy_fire' | 'opd_waiting_fire' | 'ward_fire' | 'corridor_smoke' | 'lab_chemical_fire' | 'custom'
  incidentLocationRoomId: string
  incidentLocationLabel: string
  affectedFloor: string
  affectedFloorNumber: number
  affectedDepartment: string
  affectedZones: string[]
  blockedPaths: string[]
  blockedExits: string[]
  approveEvacuationLift: boolean
  simulationSpeed: number
  scenarioStatus: 'draft' | 'running' | 'paused' | 'completed' | 'reset'
  elapsedSeconds: number
  isDemo: boolean
  createdBy: string
  createdAt?: string
}

export interface EmergencyExit {
  exitId: string
  floorId: string
  floorNumber: number
  exitName: string
  location: string
  navNodeId: string
  coordinates: { x: number; y: number; z: number }
  accessibility: boolean
  availabilityStatus: 'available' | 'restricted' | 'blocked'
  assemblyPointId: string
  assemblyPointName: string
  assemblyCoordinates: { x: number; y: number; z: number }
  capacityFlow: number
}

export interface EvacuationWaypoint {
  nodeId: string
  label: string
  floorId: string
  floorNumber: number
  nodeType: string
  coordinates: { x: number; y: number; z: number }
}

export interface SimulationOccupant {
  simulationOccupantId: string
  scenarioId: string
  displayLabel: string
  occupantCategory: OccupantCategory
  startingRoom: string
  startingRoomNumber: string
  startingNodeId: string
  floorId: string
  floorNumber: number
  destinationExit: string | null
  destinationExitName: string | null
  assemblyPointName: string | null
  assignedRoute: EvacuationWaypoint[]
  routeStatus: 'approved' | 'assisted_refuge' | 'no_route_intervention_required'
  assistanceRequired: boolean
  assignedStaffTeam: string | null
  movementStatus: OccupantMovementStatus
  progressRatio: number
  speedMps: number
  isDemo: boolean
}

export interface EvacuationFloorProgress {
  scenarioId: string
  floorId: string
  floorNumber: number
  floorName: string
  totalOccupants: number
  evacuatedCount: number
  evacuatingCount: number
  assistanceRequiredCount: number
  awaitingCoordinationCount: number
  remainingCount: number
  noRouteCount: number
  recordedAt: string
}

export interface EvacuationRouteBundle {
  routeId: string
  floorId: string
  floorNumber: number
  destinationExit: string | null
  destinationExitName: string | null
  routeStatus: 'approved' | 'assisted_refuge' | 'no_route_intervention_required'
  accessibleOnly: boolean
  waypoints: EvacuationWaypoint[]
}

export interface ScenarioPlanSummary {
  scenario: HospitalEvacuationScenario
  exits: EmergencyExit[]
  openExits: EmergencyExit[]
  affectedRoomIds: string[]
  blockedNodeIds: string[]
  evacuationRoutes: EvacuationRouteBundle[]
  occupants: SimulationOccupant[]
  floorProgress: EvacuationFloorProgress[]
}

export interface EmergencyAcknowledgement {
  ackId: string
  incidentId: string
  scenarioId: string
  staffId: string
  staffName: string
  staffRole: string
  acknowledgementStatus: 'acknowledged' | 'en_route' | 'assisting_patients' | 'sector_cleared'
  responseNotes: string
  acknowledgedAt: string
}

export interface EmergencyIncident {
  incidentId: string
  scenarioId: string
  scenarioName: string
  incidentLocation: string
  affectedFloorId: string
  affectedFloorName: string
  affectedDepartment: string
  affectedZones: string[]
  blockedPaths: string[]
  severityLabel: string
  status: 'active' | 'paused' | 'resolved'
  approvedRoutesSummary: string[]
  assistanceSummary: string
  isSimulated: boolean
  createdBy: string
  createdAt: string
  closedAt: string | null
  acknowledgements?: EmergencyAcknowledgement[]
}

export interface EmergencyIntegrationContext {
  crowdByFloor: {
    floorId: string
    floorName: string
    totalReportedCrowd: number
    congestedZones: { zoneId: string; zoneName: string; crowdStatus: string; occupancy: string }[]
    isStale: boolean
    lastUpdatedMinutesAgo: number | null
    safetyNote: string
  }[]
  visitorLocations: {
    shareId: string
    passLabel: string
    assignedRoomNumber: string
    assignedRoomName: string
    floorName: string
    departmentName: string
    lastCheckpointLabel: string | null
    lastCheckpointFloorId: string | null
    recordedAt: string
    ageMinutes: number | null
    isStale: boolean
    locationNotice: string
  }[]
  respiratoryAttentionSummary: {
    attentionPatientsCount: number
    note: string
  }
  sharedHospitalLayout: {
    floorCount: number
    roomCount: number
    navNodeCount: number
  }
}
