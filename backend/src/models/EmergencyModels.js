import mongoose from 'mongoose'

const evacuationScenarioSchema = new mongoose.Schema(
  {
    scenarioId: { type: String, required: true, unique: true, index: true },
    scenarioName: { type: String, required: true },
    incidentType: {
      type: String,
      enum: ['pharmacy_fire', 'opd_waiting_fire', 'ward_fire', 'corridor_smoke', 'lab_chemical_fire', 'custom'],
      default: 'pharmacy_fire',
    },
    incidentLocationRoomId: { type: String, required: true },
    incidentLocationLabel: { type: String, required: true },
    affectedFloor: { type: String, required: true },
    affectedFloorNumber: { type: Number, required: true },
    affectedDepartment: { type: String, required: true },
    affectedZones: { type: [String], default: [] },
    blockedPaths: { type: [String], default: [] },
    blockedExits: { type: [String], default: [] },
    approveEvacuationLift: { type: Boolean, default: false },
    simulationSpeed: { type: Number, default: 1 },
    scenarioStatus: {
      type: String,
      enum: ['draft', 'running', 'paused', 'completed', 'reset'],
      default: 'draft',
    },
    elapsedSeconds: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: true },
    createdBy: { type: String, default: 'usr-admin-1' },
  },
  { timestamps: true, collection: 'evacuationscenarios' },
)

export const EvacuationScenarioModel =
  mongoose.models.EvacuationScenario ||
  mongoose.model('EvacuationScenario', evacuationScenarioSchema)

const emergencyExitSchema = new mongoose.Schema(
  {
    exitId: { type: String, required: true, unique: true, index: true },
    floorId: { type: String, required: true, index: true },
    floorNumber: { type: Number, required: true },
    exitName: { type: String, required: true },
    location: { type: String, required: true },
    navNodeId: { type: String, required: true },
    coordinates: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      z: { type: Number, required: true },
    },
    accessibility: { type: Boolean, default: true },
    availabilityStatus: {
      type: String,
      enum: ['available', 'restricted', 'blocked'],
      default: 'available',
    },
    assemblyPointId: { type: String, required: true },
    assemblyPointName: { type: String, required: true },
    assemblyCoordinates: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      z: { type: Number, required: true },
    },
    capacityFlow: { type: Number, default: 2.2 },
  },
  { timestamps: true, collection: 'emergencyexits' },
)

export const EmergencyExitModel =
  mongoose.models.EmergencyExit ||
  mongoose.model('EmergencyExit', emergencyExitSchema)

const assignedRoutePointSchema = new mongoose.Schema(
  {
    nodeId: String,
    label: String,
    floorId: String,
    floorNumber: Number,
    nodeType: String,
    coordinates: {
      x: Number,
      y: Number,
      z: Number,
    },
  },
  { _id: false },
)

const simulationOccupantSchema = new mongoose.Schema(
  {
    simulationOccupantId: { type: String, required: true, index: true },
    scenarioId: { type: String, required: true, index: true },
    displayLabel: { type: String, required: true },
    occupantCategory: {
      type: String,
      enum: ['mobile_patient', 'wheelchair_user', 'bedridden_patient', 'icu_patient', 'visitor', 'staff'],
      required: true,
    },
    startingRoom: { type: String, required: true },
    startingRoomNumber: { type: String, required: true },
    startingNodeId: { type: String, required: true },
    floorId: { type: String, required: true },
    floorNumber: { type: Number, required: true },
    destinationExit: { type: String, default: null },
    destinationExitName: { type: String, default: null },
    assemblyPointName: { type: String, default: null },
    assignedRoute: { type: [assignedRoutePointSchema], default: [] },
    routeStatus: {
      type: String,
      enum: ['approved', 'assisted_refuge', 'no_route_intervention_required'],
      default: 'approved',
    },
    assistanceRequired: { type: Boolean, default: false },
    assignedStaffTeam: { type: String, default: null },
    movementStatus: {
      type: String,
      enum: [
        'awaiting_evacuation',
        'assistance_required',
        'evacuating',
        'reached_safe_exit',
        'awaiting_staff_coordination',
      ],
      default: 'awaiting_evacuation',
    },
    progressRatio: { type: Number, default: 0 },
    speedMps: { type: Number, default: 1.2 },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'simulationoccupants' },
)

simulationOccupantSchema.index({ scenarioId: 1, simulationOccupantId: 1 }, { unique: true })

export const SimulationOccupantModel =
  mongoose.models.SimulationOccupant ||
  mongoose.model('SimulationOccupant', simulationOccupantSchema)

const evacuationProgressSchema = new mongoose.Schema(
  {
    scenarioId: { type: String, required: true, index: true },
    floorId: { type: String, required: true },
    floorNumber: { type: Number, required: true },
    floorName: { type: String, required: true },
    totalOccupants: { type: Number, default: 0 },
    evacuatedCount: { type: Number, default: 0 },
    evacuatingCount: { type: Number, default: 0 },
    assistanceRequiredCount: { type: Number, default: 0 },
    awaitingCoordinationCount: { type: Number, default: 0 },
    remainingCount: { type: Number, default: 0 },
    noRouteCount: { type: Number, default: 0 },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'evacuationprogress' },
)

evacuationProgressSchema.index({ scenarioId: 1, floorId: 1 }, { unique: true })

export const EvacuationProgressModel =
  mongoose.models.EvacuationProgress ||
  mongoose.model('EvacuationProgress', evacuationProgressSchema)

const emergencyIncidentSchema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, unique: true, index: true },
    scenarioId: { type: String, required: true, index: true },
    scenarioName: { type: String, required: true },
    incidentLocation: { type: String, required: true },
    affectedFloorId: { type: String, required: true },
    affectedFloorName: { type: String, required: true },
    affectedDepartment: { type: String, required: true },
    affectedZones: { type: [String], default: [] },
    blockedPaths: { type: [String], default: [] },
    severityLabel: { type: String, default: 'Simulated Critical Fire Drill' },
    status: { type: String, enum: ['active', 'paused', 'resolved'], default: 'active', index: true },
    approvedRoutesSummary: { type: [String], default: [] },
    assistanceSummary: { type: String, default: '' },
    isSimulated: { type: Boolean, default: true },
    createdBy: { type: String, default: 'usr-admin-1' },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'emergencyincidents' },
)

export const EmergencyIncidentModel =
  mongoose.models.EmergencyIncident ||
  mongoose.model('EmergencyIncident', emergencyIncidentSchema)

const emergencyAcknowledgementSchema = new mongoose.Schema(
  {
    ackId: { type: String, required: true, unique: true, index: true },
    incidentId: { type: String, required: true, index: true },
    scenarioId: { type: String, required: true },
    staffId: { type: String, required: true },
    staffName: { type: String, required: true },
    staffRole: { type: String, default: 'staff' },
    acknowledgementStatus: {
      type: String,
      enum: ['acknowledged', 'en_route', 'assisting_patients', 'sector_cleared'],
      default: 'acknowledged',
    },
    responseNotes: { type: String, default: '' },
    acknowledgedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'emergencyacknowledgements' },
)

export const EmergencyAcknowledgementModel =
  mongoose.models.EmergencyAcknowledgement ||
  mongoose.model('EmergencyAcknowledgement', emergencyAcknowledgementSchema)
