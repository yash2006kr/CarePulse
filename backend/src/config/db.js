import mongoose from 'mongoose'

let dbConnected = false

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim()
  if (!uri) {
    console.info('[CarePulse DB] MONGODB_URI not set — running with structured demo dataset fallback.')
    dbConnected = false
    return false
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    })
    dbConnected = true
    console.info('[CarePulse DB] Connected to MongoDB Atlas.')
    return true
  } catch (error) {
    dbConnected = false
    console.warn('[CarePulse DB] MongoDB connection failed; falling back to demo dataset:', error.message)
    return false
  }
}

export function isDatabaseConnected() {
  return dbConnected && mongoose.connection.readyState === 1
}
