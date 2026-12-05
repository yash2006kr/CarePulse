import mongoose from 'mongoose'

const evacuationScenarioSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    hazardType: { type: String, enum: ['fire', 'smoke', 'structural', 'drill'], default: 'fire' },
    affectedZone: { type: String, required: true },
    floor: { type: String, required: true },
    blockedExits: [{ type: String }],
    recommendedExits: [{ type: String }],
    estimatedClearTimeSec: { type: Number, default: null },
    status: { type: String, enum: ['blueprint', 'ready', 'active'], default: 'blueprint' },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export const EvacuationScenarioModel =
  mongoose.models.EvacuationScenario || mongoose.model('EvacuationScenario', evacuationScenarioSchema)
