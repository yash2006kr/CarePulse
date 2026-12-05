import { isDatabaseConnected } from '../config/db.js'
import {
  DoctorProfileModel,
  HospitalAppointmentModel,
  HospitalDepartmentModel,
  HospitalFloorModel,
  HospitalRoomModel,
  NavigationNodeModel,
  VisitorCheckpointModel,
  VisitorShareModel,
} from '../models/HospitalModels.js'

const memFloors = new Map()
const memDepartments = new Map()
const memRooms = new Map()
const memDoctors = new Map()
const memAppointments = new Map()
const memNavNodes = new Map()
const memShares = new Map()
const memCheckpoints = []

function norm(doc) {
  if (!doc) return null
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  if (obj._id && !obj.id) obj.id = String(obj._id)
  return obj
}

const FLOOR_H = 4.2

function buildInitialFloors() {
  return [
    {
      floorId: 'floor-0',
      floorName: 'Ground Floor',
      floorNumber: 0,
      elevationY: 0,
      footprint: { width: 56, depth: 32 },
      layoutConfiguration: {
        mainCorridorZ: 0,
        crossCorridorXs: [-16, 0, 16],
        landmarks: ['Main Entrance', 'Reception & Registration', 'Emergency Department', 'Pharmacy', 'Radiology'],
      },
    },
    {
      floorId: 'floor-1',
      floorName: 'First Floor',
      floorNumber: 1,
      elevationY: FLOOR_H,
      footprint: { width: 56, depth: 32 },
      layoutConfiguration: {
        mainCorridorZ: 0,
        crossCorridorXs: [-16, 0, 16],
        landmarks: ['OPD Waiting Area', 'General Medicine', 'Dermatology', 'Paediatrics', 'ENT', 'Laboratories'],
      },
    },
    {
      floorId: 'floor-2',
      floorName: 'Second Floor',
      floorNumber: 2,
      elevationY: FLOOR_H * 2,
      footprint: { width: 56, depth: 32 },
      layoutConfiguration: {
        mainCorridorZ: 0,
        crossCorridorXs: [-16, 0, 16],
        landmarks: ['Pulmonology', 'Cardiology', 'Neurology', 'Orthopaedics', 'General Wards 2A & 2B'],
      },
    },
    {
      floorId: 'floor-3',
      floorName: 'Third Floor',
      floorNumber: 3,
      elevationY: FLOOR_H * 3,
      footprint: { width: 56, depth: 32 },
      layoutConfiguration: {
        mainCorridorZ: 0,
        crossCorridorXs: [-16, 0, 16],
        landmarks: ['Intensive Care Unit (ICU)', 'Operation Theatres', 'Post-Op Recovery', 'Family Lounge'],
      },
    },
  ]
}

function buildInitialDepartments() {
  return [
    { departmentId: 'dept-front', departmentName: 'Reception & Admissions', floorId: 'floor-0', floorNumber: 0, colorHex: '#0284c7', description: 'Main arrival desk, patient registration, and visitor passes.' },
    { departmentId: 'dept-er', departmentName: 'Emergency Department', floorId: 'floor-0', floorNumber: 0, colorHex: '#e11d48', description: '24/7 acute trauma, triage, and emergency resuscitation.' },
    { departmentId: 'dept-pharm', departmentName: 'Pharmacy', floorId: 'floor-0', floorNumber: 0, colorHex: '#059669', description: 'Outpatient and inpatient medication dispensing.' },
    { departmentId: 'dept-rad', departmentName: 'Radiology', floorId: 'floor-0', floorNumber: 0, colorHex: '#d97706', description: 'Digital X-Ray, CT, MRI, and ultrasound imaging.' },
    { departmentId: 'dept-gen', departmentName: 'General Medicine', floorId: 'floor-1', floorNumber: 1, colorHex: '#0d9488', description: 'Primary adult internal medicine & outpatient consultations.' },
    { departmentId: 'dept-derm', departmentName: 'Dermatology', floorId: 'floor-1', floorNumber: 1, colorHex: '#0d9488', description: 'Clinical dermatology and skin diagnostics.' },
    { departmentId: 'dept-paed', departmentName: 'Paediatrics', floorId: 'floor-1', floorNumber: 1, colorHex: '#0284c7', description: 'Child health, immunization, and paediatric outpatient care.' },
    { departmentId: 'dept-ent', departmentName: 'ENT', floorId: 'floor-1', floorNumber: 1, colorHex: '#0d9488', description: 'Ear, nose, and throat specialty clinic.' },
    { departmentId: 'dept-lab', departmentName: 'Laboratories', floorId: 'floor-1', floorNumber: 1, colorHex: '#059669', description: 'Clinical pathology, hematology, and sample collection.' },
    { departmentId: 'dept-pulm', departmentName: 'Pulmonology', floorId: 'floor-2', floorNumber: 2, colorHex: '#0d9488', description: 'Respiratory medicine, asthma, and inpatient pulmonary care.' },
    { departmentId: 'dept-card', departmentName: 'Cardiology', floorId: 'floor-2', floorNumber: 2, colorHex: '#0284c7', description: 'Cardiac consultations, ECG, and telemetry monitoring.' },
    { departmentId: 'dept-neuro', departmentName: 'Neurology', floorId: 'floor-2', floorNumber: 2, colorHex: '#4f46e5', description: 'Neurological evaluation and neuro-rehabilitation.' },
    { departmentId: 'dept-orth', departmentName: 'Orthopaedics', floorId: 'floor-2', floorNumber: 2, colorHex: '#0d9488', description: 'Musculoskeletal care, fracture clinic, and mobility.' },
    { departmentId: 'dept-wards', departmentName: 'General Patient Wards', floorId: 'floor-2', floorNumber: 2, colorHex: '#0284c7', description: 'Inpatient recovery rooms and nursing stations.' },
    { departmentId: 'dept-icu', departmentName: 'ICU & Surgical Suite', floorId: 'floor-3', floorNumber: 3, colorHex: '#4f46e5', description: 'Intensive care beds, sterile operating theatres, and post-op.' },
  ]
}

function buildInitialRooms() {
  const y0 = 0
  const y1 = FLOOR_H
  const y2 = FLOOR_H * 2
  const y3 = FLOOR_H * 3

  return [
    // Ground Floor (Y = 0)
    { roomId: 'rm-entrance', roomNumber: 'G-ENT', roomName: 'Main Entrance', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-front', departmentName: 'Reception & Admissions', roomType: 'entrance', availabilityStatus: 'available', coordinates3D: { x: 0, y: y0, z: 13.5, w: 8, d: 4, h: 3.6 }, navNodeId: 'node-entrance', crowdZoneId: 'zone-reception' },
    { roomId: 'rm-g01', roomNumber: 'G01', roomName: 'Reception & Registration', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-front', departmentName: 'Reception & Admissions', roomType: 'reception', availabilityStatus: 'available', coordinates3D: { x: -8, y: y0, z: 9, w: 9, d: 6, h: 3.4 }, navNodeId: 'node-g01', crowdZoneId: 'zone-registration' },
    { roomId: 'rm-g02', roomNumber: 'G02', roomName: 'Emergency Department', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-er', departmentName: 'Emergency Department', roomType: 'emergency', availabilityStatus: 'available', coordinates3D: { x: 18, y: y0, z: 9, w: 12, d: 8, h: 3.4 }, navNodeId: 'node-g02', crowdZoneId: 'zone-er-waiting' },
    { roomId: 'rm-g03', roomNumber: 'G03', roomName: 'Hospital Pharmacy', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-pharm', departmentName: 'Pharmacy', roomType: 'pharmacy', availabilityStatus: 'available', coordinates3D: { x: 8, y: y0, z: -9, w: 9, d: 6, h: 3.4 }, navNodeId: 'node-g03', crowdZoneId: 'zone-pharmacy' },
    { roomId: 'rm-g04', roomNumber: 'G04', roomName: 'Radiology Department', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-rad', departmentName: 'Radiology', roomType: 'radiology', availabilityStatus: 'available', coordinates3D: { x: 19, y: y0, z: -9, w: 10, d: 7, h: 3.4 }, navNodeId: 'node-g04', crowdZoneId: null },
    { roomId: 'rm-g05', roomNumber: 'G05', roomName: 'Main Waiting Area', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-front', departmentName: 'Reception & Admissions', roomType: 'waiting', availabilityStatus: 'available', coordinates3D: { x: -7, y: y0, z: -9, w: 10, d: 6, h: 3.4 }, navNodeId: 'node-g05', crowdZoneId: 'zone-reception' },
    { roomId: 'rm-g06', roomNumber: 'G-WC', roomName: 'Ground Floor Restrooms', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-front', departmentName: 'Reception & Admissions', roomType: 'restroom', availabilityStatus: 'available', coordinates3D: { x: -20, y: y0, z: -9, w: 5, d: 5, h: 3.4 }, navNodeId: 'node-g06', crowdZoneId: null },
    { roomId: 'rm-g-elev', roomNumber: 'ELV-G', roomName: 'Main Elevator Core (G)', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-front', departmentName: 'Common Facilities', roomType: 'elevator', availabilityStatus: 'available', coordinates3D: { x: -16, y: y0, z: 4.5, w: 4, d: 4, h: 3.8 }, navNodeId: 'node-g-elev', crowdZoneId: null },
    { roomId: 'rm-g-stair-w', roomNumber: 'STR-GW', roomName: 'West Staircase (G)', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-front', departmentName: 'Common Facilities', roomType: 'staircase', availabilityStatus: 'available', coordinates3D: { x: -23, y: y0, z: 4.5, w: 4.5, d: 5, h: 3.8 }, navNodeId: 'node-g-stair-w', crowdZoneId: null },
    { roomId: 'rm-g-stair-e', roomNumber: 'STR-GE', roomName: 'East Emergency Exit & Stair (G)', floorId: 'floor-0', floorNumber: 0, departmentId: 'dept-front', departmentName: 'Common Facilities', roomType: 'exit', availabilityStatus: 'available', coordinates3D: { x: 24, y: y0, z: -3.5, w: 4, d: 4.5, h: 3.6 }, navNodeId: 'node-g-stair-e', crowdZoneId: null },

    // First Floor (Y = 4.2) — OPD & Laboratories
    { roomId: 'rm-101', roomNumber: '101', roomName: 'OPD Waiting Area', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-gen', departmentName: 'General Medicine', roomType: 'opd', availabilityStatus: 'available', coordinates3D: { x: -6, y: y1, z: 8.5, w: 11, d: 6.5, h: 3.4 }, navNodeId: 'node-101', crowdZoneId: 'zone-opd-waiting' },
    { roomId: 'rm-102', roomNumber: '102', roomName: 'Consultation Room 102', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-gen', departmentName: 'General Medicine', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: 7, y: y1, z: 8.5, w: 7, d: 6, h: 3.4 }, navNodeId: 'node-102', crowdZoneId: null },
    { roomId: 'rm-103', roomNumber: '103', roomName: 'Consultation Room 103', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-derm', departmentName: 'Dermatology', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: 17, y: y1, z: 8.5, w: 7, d: 6, h: 3.4 }, navNodeId: 'node-103', crowdZoneId: null },
    { roomId: 'rm-104', roomNumber: '104', roomName: 'Consultation Room 104', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-paed', departmentName: 'Paediatrics', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: -6, y: y1, z: -8.5, w: 8, d: 6, h: 3.4 }, navNodeId: 'node-104', crowdZoneId: null },
    { roomId: 'rm-105', roomNumber: '105', roomName: 'Consultation Room 105', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-ent', departmentName: 'ENT', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: 6, y: y1, z: -8.5, w: 8, d: 6, h: 3.4 }, navNodeId: 'node-105', crowdZoneId: null },
    { roomId: 'rm-106', roomNumber: '106', roomName: 'Clinical Laboratories', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-lab', departmentName: 'Laboratories', roomType: 'laboratory', availabilityStatus: 'available', coordinates3D: { x: 18, y: y1, z: -8.5, w: 10, d: 6.5, h: 3.4 }, navNodeId: 'node-106', crowdZoneId: 'zone-lab-waiting' },
    { roomId: 'rm-107', roomNumber: '1F-WC', roomName: 'First Floor Restrooms', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-gen', departmentName: 'Common Facilities', roomType: 'restroom', availabilityStatus: 'available', coordinates3D: { x: -20, y: y1, z: -8.5, w: 5, d: 5, h: 3.4 }, navNodeId: 'node-107', crowdZoneId: null },
    { roomId: 'rm-1-elev', roomNumber: 'ELV-1', roomName: 'Main Elevator Core (1F)', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-gen', departmentName: 'Common Facilities', roomType: 'elevator', availabilityStatus: 'available', coordinates3D: { x: -16, y: y1, z: 4.5, w: 4, d: 4, h: 3.8 }, navNodeId: 'node-1-elev', crowdZoneId: null },
    { roomId: 'rm-1-stair-w', roomNumber: 'STR-1W', roomName: 'West Staircase (1F)', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-gen', departmentName: 'Common Facilities', roomType: 'staircase', availabilityStatus: 'available', coordinates3D: { x: -23, y: y1, z: 4.5, w: 4.5, d: 5, h: 3.8 }, navNodeId: 'node-1-stair-w', crowdZoneId: null },
    { roomId: 'rm-1-stair-e', roomNumber: 'STR-1E', roomName: 'East Staircase (1F)', floorId: 'floor-1', floorNumber: 1, departmentId: 'dept-gen', departmentName: 'Common Facilities', roomType: 'staircase', availabilityStatus: 'available', coordinates3D: { x: 24, y: y1, z: -3.5, w: 4, d: 4.5, h: 3.6 }, navNodeId: 'node-1-stair-e', crowdZoneId: null },

    // Second Floor (Y = 8.4) — Specialty Clinics & Inpatient Wards
    { roomId: 'rm-201', roomNumber: '201', roomName: 'Specialty Waiting Lounge', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-card', departmentName: 'Cardiology', roomType: 'waiting', availabilityStatus: 'available', coordinates3D: { x: -8, y: y2, z: 8.5, w: 8, d: 6, h: 3.4 }, navNodeId: 'node-201', crowdZoneId: 'zone-lift-lobby' },
    { roomId: 'rm-202', roomNumber: '202', roomName: 'Consultation Room 202', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-pulm', departmentName: 'Pulmonology', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: 2, y: y2, z: 8.5, w: 7, d: 6, h: 3.4 }, navNodeId: 'node-202', crowdZoneId: null },
    { roomId: 'rm-203', roomNumber: '203', roomName: 'Consultation Room 203', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-card', departmentName: 'Cardiology', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: 11, y: y2, z: 8.5, w: 7, d: 6, h: 3.4 }, navNodeId: 'node-203', crowdZoneId: null },
    { roomId: 'rm-204', roomNumber: '204', roomName: 'Consultation Room 204', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-neuro', departmentName: 'Neurology', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: 20, y: y2, z: 8.5, w: 7, d: 6, h: 3.4 }, navNodeId: 'node-204', crowdZoneId: null },
    { roomId: 'rm-205', roomNumber: '205', roomName: 'Consultation Room 205', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-orth', departmentName: 'Orthopaedics', roomType: 'consultation', availabilityStatus: 'available', coordinates3D: { x: -6, y: y2, z: -8.5, w: 8, d: 6, h: 3.4 }, navNodeId: 'node-205', crowdZoneId: null },
    { roomId: 'rm-206', roomNumber: '206', roomName: 'General Patient Ward 2A', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-wards', departmentName: 'General Patient Wards', roomType: 'ward', availabilityStatus: 'occupied', coordinates3D: { x: 6, y: y2, z: -8.5, w: 9, d: 6.5, h: 3.4 }, navNodeId: 'node-206', crowdZoneId: null },
    { roomId: 'rm-207', roomNumber: '207', roomName: 'General Patient Ward 2B', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-wards', departmentName: 'General Patient Wards', roomType: 'ward', availabilityStatus: 'occupied', coordinates3D: { x: 18, y: y2, z: -8.5, w: 9, d: 6.5, h: 3.4 }, navNodeId: 'node-207', crowdZoneId: null },
    { roomId: 'rm-208', roomNumber: '2F-WC', roomName: 'Second Floor Restrooms', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-wards', departmentName: 'Common Facilities', roomType: 'restroom', availabilityStatus: 'available', coordinates3D: { x: -20, y: y2, z: -8.5, w: 5, d: 5, h: 3.4 }, navNodeId: 'node-208', crowdZoneId: null },
    { roomId: 'rm-2-elev', roomNumber: 'ELV-2', roomName: 'Main Elevator Core (2F)', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-wards', departmentName: 'Common Facilities', roomType: 'elevator', availabilityStatus: 'available', coordinates3D: { x: -16, y: y2, z: 4.5, w: 4, d: 4, h: 3.8 }, navNodeId: 'node-2-elev', crowdZoneId: 'zone-lift-lobby' },
    { roomId: 'rm-2-stair-w', roomNumber: 'STR-2W', roomName: 'West Staircase (2F)', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-wards', departmentName: 'Common Facilities', roomType: 'staircase', availabilityStatus: 'available', coordinates3D: { x: -23, y: y2, z: 4.5, w: 4.5, d: 5, h: 3.8 }, navNodeId: 'node-2-stair-w', crowdZoneId: null },
    { roomId: 'rm-2-stair-e', roomNumber: 'STR-2E', roomName: 'East Staircase (2F)', floorId: 'floor-2', floorNumber: 2, departmentId: 'dept-wards', departmentName: 'Common Facilities', roomType: 'staircase', availabilityStatus: 'available', coordinates3D: { x: 24, y: y2, z: -3.5, w: 4, d: 4.5, h: 3.6 }, navNodeId: 'node-2-stair-e', crowdZoneId: null },

    // Third Floor (Y = 12.6) — ICU & Operation Theatres
    { roomId: 'rm-301', roomNumber: '301', roomName: 'Intensive Care Unit (ICU)', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'ICU & Surgical Suite', roomType: 'icu', availabilityStatus: 'occupied', coordinates3D: { x: -6, y: y3, z: 8.5, w: 12, d: 7, h: 3.4 }, navNodeId: 'node-301', crowdZoneId: null },
    { roomId: 'rm-302', roomNumber: '302', roomName: 'Operation Theatre 1', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'ICU & Surgical Suite', roomType: 'operation_theatre', availabilityStatus: 'reserved', coordinates3D: { x: 9, y: y3, z: 8.5, w: 9, d: 7, h: 3.4 }, navNodeId: 'node-302', crowdZoneId: null },
    { roomId: 'rm-303', roomNumber: '303', roomName: 'Operation Theatre 2', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'ICU & Surgical Suite', roomType: 'operation_theatre', availabilityStatus: 'available', coordinates3D: { x: 20, y: y3, z: 8.5, w: 8, d: 7, h: 3.4 }, navNodeId: 'node-303', crowdZoneId: null },
    { roomId: 'rm-304', roomNumber: '304', roomName: 'Post-Op Recovery Ward', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'ICU & Surgical Suite', roomType: 'ward', availabilityStatus: 'occupied', coordinates3D: { x: 10, y: y3, z: -8.5, w: 12, d: 6.5, h: 3.4 }, navNodeId: 'node-304', crowdZoneId: null },
    { roomId: 'rm-305', roomNumber: '305', roomName: 'Surgical Family Waiting Lounge', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'ICU & Surgical Suite', roomType: 'waiting', availabilityStatus: 'available', coordinates3D: { x: -6, y: y3, z: -8.5, w: 10, d: 6.5, h: 3.4 }, navNodeId: 'node-305', crowdZoneId: null },
    { roomId: 'rm-3-elev', roomNumber: 'ELV-3', roomName: 'Main Elevator Core (3F)', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'Common Facilities', roomType: 'elevator', availabilityStatus: 'available', coordinates3D: { x: -16, y: y3, z: 4.5, w: 4, d: 4, h: 3.8 }, navNodeId: 'node-3-elev', crowdZoneId: null },
    { roomId: 'rm-3-stair-w', roomNumber: 'STR-3W', roomName: 'West Staircase (3F)', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'Common Facilities', roomType: 'staircase', availabilityStatus: 'available', coordinates3D: { x: -23, y: y3, z: 4.5, w: 4.5, d: 5, h: 3.8 }, navNodeId: 'node-3-stair-w', crowdZoneId: null },
    { roomId: 'rm-3-stair-e', roomNumber: 'STR-3E', roomName: 'East Staircase (3F)', floorId: 'floor-3', floorNumber: 3, departmentId: 'dept-icu', departmentName: 'Common Facilities', roomType: 'staircase', availabilityStatus: 'available', coordinates3D: { x: 24, y: y3, z: -3.5, w: 4, d: 4.5, h: 3.6 }, navNodeId: 'node-3-stair-e', crowdZoneId: null },
  ]
}

function buildInitialNavNodes() {
  const nodes = new Map()
  const add = (nodeId, floorId, floorNumber, label, nodeType, x, y, z, crowdZoneId = null) => {
    nodes.set(nodeId, {
      nodeId,
      floorId,
      floorNumber,
      label,
      nodeType,
      coordinates: { x, y, z },
      crowdZoneId,
      connections: [],
    })
  }

  const link = (aId, bId, edgeKind = 'corridor', accessible = true, customDist = null) => {
    const a = nodes.get(aId)
    const b = nodes.get(bId)
    if (!a || !b) return
    const dx = a.coordinates.x - b.coordinates.x
    const dy = a.coordinates.y - b.coordinates.y
    const dz = a.coordinates.z - b.coordinates.z
    const dist = customDist ?? Number(Math.hypot(dx, dy, dz).toFixed(2))
    a.connections.push({ targetNodeId: bId, distance: dist, edgeKind, accessible })
    b.connections.push({ targetNodeId: aId, distance: dist, edgeKind, accessible })
  }

  // Build consistent corridor backbone for floors 0..3
  const floors = [
    { id: 'floor-0', num: 0, y: 0.4, prefix: 'g', elevCrowd: null },
    { id: 'floor-1', num: 1, y: FLOOR_H + 0.4, prefix: '1', elevCrowd: null },
    { id: 'floor-2', num: 2, y: FLOOR_H * 2 + 0.4, prefix: '2', elevCrowd: 'zone-lift-lobby' },
    { id: 'floor-3', num: 3, y: FLOOR_H * 3 + 0.4, prefix: '3', elevCrowd: null },
  ]

  for (const f of floors) {
    const p = f.prefix
    add(`node-${p}-stair-w`, f.id, f.num, `West Staircase (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'staircase', -23, f.y, 4.5)
    add(`node-${p}-corr-w`, f.id, f.num, `West Corridor Junction (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'corridor', -16, f.y, 0)
    add(`node-${p}-elev`, f.id, f.num, `Main Elevator (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'elevator', -16, f.y, 4.5, f.elevCrowd)
    add(`node-${p}-corr-c`, f.id, f.num, `Central Corridor (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'corridor', 0, f.y, 0)
    add(`node-${p}-corr-m`, f.id, f.num, `East-Mid Corridor (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'corridor', 9, f.y, 0)
    add(`node-${p}-corr-e`, f.id, f.num, `East Corridor Junction (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'corridor', 18, f.y, 0)
    add(`node-${p}-stair-e`, f.id, f.num, `East Staircase (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'staircase', 24, f.y, -3.5)

    // Secondary bypass north/south corridor loop for crowd-aware alternative routing on Ground & 1st floor
    add(`node-${p}-corr-sw`, f.id, f.num, `South Corridor Link (${f.num === 0 ? 'Ground' : `Floor ${f.num}`})`, 'corridor', -8, f.y, 4.5)

    link(`node-${p}-stair-w`, `node-${p}-elev`, 'corridor', true)
    link(`node-${p}-elev`, `node-${p}-corr-w`, 'corridor', true)
    link(`node-${p}-corr-w`, `node-${p}-corr-c`, 'corridor', true)
    link(`node-${p}-corr-c`, `node-${p}-corr-m`, 'corridor', true)
    link(`node-${p}-corr-m`, `node-${p}-corr-e`, 'corridor', true)
    link(`node-${p}-corr-e`, `node-${p}-stair-e`, 'corridor', true)
    link(`node-${p}-elev`, `node-${p}-corr-sw`, 'corridor', true)
    link(`node-${p}-corr-sw`, `node-${p}-corr-c`, 'corridor', true)
  }

  // Vertical connections (Elevators accessible=true; Stairs accessible=false)
  for (let i = 0; i < floors.length - 1; i++) {
    const a = floors[i].prefix
    const b = floors[i + 1].prefix
    link(`node-${a}-elev`, `node-${b}-elev`, 'elevator', true, 5.0)
    link(`node-${a}-stair-w`, `node-${b}-stair-w`, 'stair', false, 6.5)
    link(`node-${a}-stair-e`, `node-${b}-stair-e`, 'stair', false, 6.5)
  }

  // Ground floor rooms
  add('node-entrance', 'floor-0', 0, 'Main Entrance', 'entrance', 0, 0.4, 13.5, 'zone-reception')
  add('node-g01', 'floor-0', 0, 'Reception & Registration (G01)', 'room', -8, 0.4, 9, 'zone-registration')
  add('node-g02', 'floor-0', 0, 'Emergency Department (G02)', 'room', 18, 0.4, 9, 'zone-er-waiting')
  add('node-g03', 'floor-0', 0, 'Hospital Pharmacy (G03)', 'room', 8, 0.4, -9, 'zone-pharmacy')
  add('node-g04', 'floor-0', 0, 'Radiology Department (G04)', 'room', 19, 0.4, -9)
  add('node-g05', 'floor-0', 0, 'Main Waiting Area (G05)', 'room', -7, 0.4, -9, 'zone-reception')
  add('node-g06', 'floor-0', 0, 'Ground Floor Restrooms', 'room', -20, 0.4, -9)

  link('node-entrance', 'node-g-corr-c', 'corridor', true)
  link('node-entrance', 'node-g01', 'corridor', true)
  link('node-g01', 'node-g-corr-sw', 'door', true)
  link('node-g01', 'node-g-corr-c', 'door', true)
  link('node-g02', 'node-g-corr-e', 'door', true)
  link('node-g03', 'node-g-corr-m', 'door', true)
  link('node-g04', 'node-g-corr-e', 'door', true)
  link('node-g05', 'node-g-corr-c', 'door', true)
  link('node-g06', 'node-g-corr-w', 'door', true)

  // First floor rooms
  add('node-101', 'floor-1', 1, 'OPD Waiting Area (101)', 'room', -6, FLOOR_H + 0.4, 8.5, 'zone-opd-waiting')
  add('node-102', 'floor-1', 1, 'Consultation Room 102', 'room', 7, FLOOR_H + 0.4, 8.5)
  add('node-103', 'floor-1', 1, 'Consultation Room 103', 'room', 17, FLOOR_H + 0.4, 8.5)
  add('node-104', 'floor-1', 1, 'Consultation Room 104', 'room', -6, FLOOR_H + 0.4, -8.5)
  add('node-105', 'floor-1', 1, 'Consultation Room 105', 'room', 6, FLOOR_H + 0.4, -8.5)
  add('node-106', 'floor-1', 1, 'Clinical Laboratories (106)', 'room', 18, FLOOR_H + 0.4, -8.5, 'zone-lab-waiting')
  add('node-107', 'floor-1', 1, 'First Floor Restrooms', 'room', -20, FLOOR_H + 0.4, -8.5)

  link('node-101', 'node-1-corr-sw', 'door', true)
  link('node-101', 'node-1-corr-c', 'door', true)
  link('node-102', 'node-1-corr-m', 'door', true)
  link('node-103', 'node-1-corr-e', 'door', true)
  link('node-104', 'node-1-corr-c', 'door', true)
  link('node-105', 'node-1-corr-m', 'door', true)
  link('node-106', 'node-1-corr-e', 'door', true)
  link('node-107', 'node-1-corr-w', 'door', true)

  // Second floor rooms
  add('node-201', 'floor-2', 2, 'Specialty Waiting Lounge (201)', 'room', -8, FLOOR_H * 2 + 0.4, 8.5, 'zone-lift-lobby')
  add('node-202', 'floor-2', 2, 'Consultation Room 202', 'room', 2, FLOOR_H * 2 + 0.4, 8.5)
  add('node-203', 'floor-2', 2, 'Consultation Room 203', 'room', 11, FLOOR_H * 2 + 0.4, 8.5)
  add('node-204', 'floor-2', 2, 'Consultation Room 204', 'room', 20, FLOOR_H * 2 + 0.4, 8.5)
  add('node-205', 'floor-2', 2, 'Consultation Room 205', 'room', -6, FLOOR_H * 2 + 0.4, -8.5)
  add('node-206', 'floor-2', 2, 'General Patient Ward 2A (206)', 'room', 6, FLOOR_H * 2 + 0.4, -8.5)
  add('node-207', 'floor-2', 2, 'General Patient Ward 2B (207)', 'room', 18, FLOOR_H * 2 + 0.4, -8.5)
  add('node-208', 'floor-2', 2, 'Second Floor Restrooms', 'room', -20, FLOOR_H * 2 + 0.4, -8.5)

  link('node-201', 'node-2-corr-sw', 'door', true)
  link('node-202', 'node-2-corr-c', 'door', true)
  link('node-203', 'node-2-corr-m', 'door', true)
  link('node-204', 'node-2-corr-e', 'door', true)
  link('node-205', 'node-2-corr-c', 'door', true)
  link('node-206', 'node-2-corr-m', 'door', true)
  link('node-207', 'node-2-corr-e', 'door', true)
  link('node-208', 'node-2-corr-w', 'door', true)

  // Third floor rooms
  add('node-301', 'floor-3', 3, 'Intensive Care Unit (ICU 301)', 'room', -6, FLOOR_H * 3 + 0.4, 8.5)
  add('node-302', 'floor-3', 3, 'Operation Theatre 1 (302)', 'room', 9, FLOOR_H * 3 + 0.4, 8.5)
  add('node-303', 'floor-3', 3, 'Operation Theatre 2 (303)', 'room', 20, FLOOR_H * 3 + 0.4, 8.5)
  add('node-304', 'floor-3', 3, 'Post-Op Recovery Ward (304)', 'room', 10, FLOOR_H * 3 + 0.4, -8.5)
  add('node-305', 'floor-3', 3, 'Surgical Family Waiting Lounge (305)', 'room', -6, FLOOR_H * 3 + 0.4, -8.5)

  link('node-301', 'node-3-corr-c', 'door', true)
  link('node-302', 'node-3-corr-m', 'door', true)
  link('node-303', 'node-3-corr-e', 'door', true)
  link('node-304', 'node-3-corr-m', 'door', true)
  link('node-305', 'node-3-corr-c', 'door', true)

  return Array.from(nodes.values())
}

function buildInitialDoctors() {
  const stdSlots = ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:30 AM', '02:00 PM', '03:00 PM', '04:00 PM']
  return [
    {
      doctorId: 'doc-1',
      name: 'Dr. Priya Nair',
      specialisation: 'Pulmonology & Respiratory Care',
      departmentId: 'dept-pulm',
      departmentName: 'Pulmonology',
      assignedRoomId: 'rm-202',
      assignedRoomNumber: '202',
      floorId: 'floor-2',
      avatarInitials: 'PN',
      experienceYears: 11,
      bio: 'Senior Pulmonologist specializing in asthma management, sleep-disordered breathing, and inpatient respiratory recovery.',
      availabilitySchedule: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
    {
      doctorId: 'doc-2',
      name: 'Dr. Rohan Kulkarni',
      specialisation: 'Interventional Cardiology',
      departmentId: 'dept-card',
      departmentName: 'Cardiology',
      assignedRoomId: 'rm-203',
      assignedRoomNumber: '203',
      floorId: 'floor-2',
      avatarInitials: 'RK',
      experienceYears: 14,
      bio: 'Consultant Cardiologist focused on preventive heart care, echocardiography, and cardiac telemetry.',
      availabilitySchedule: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
    {
      doctorId: 'doc-3',
      name: 'Dr. Kavya Menon',
      specialisation: 'Clinical Neurology',
      departmentId: 'dept-neuro',
      departmentName: 'Neurology',
      assignedRoomId: 'rm-204',
      assignedRoomNumber: '204',
      floorId: 'floor-2',
      avatarInitials: 'KM',
      experienceYears: 9,
      bio: 'Neurologist treating migraine, epilepsy, stroke follow-up, and movement disorders.',
      availabilitySchedule: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
    {
      doctorId: 'doc-4',
      name: 'Dr. Siddharth Rao',
      specialisation: 'Orthopaedics & Joint Mobility',
      departmentId: 'dept-orth',
      departmentName: 'Orthopaedics',
      assignedRoomId: 'rm-205',
      assignedRoomNumber: '205',
      floorId: 'floor-2',
      avatarInitials: 'SR',
      experienceYears: 12,
      bio: 'Orthopaedic surgeon specializing in sports injuries, joint preservation, and post-trauma rehabilitation.',
      availabilitySchedule: { days: ['Mon', 'Wed', 'Thu', 'Fri', 'Sat'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
    {
      doctorId: 'doc-5',
      name: 'Dr. Ananya Verma',
      specialisation: 'Internal & General Medicine',
      departmentId: 'dept-gen',
      departmentName: 'General Medicine',
      assignedRoomId: 'rm-102',
      assignedRoomNumber: '102',
      floorId: 'floor-1',
      avatarInitials: 'AV',
      experienceYears: 10,
      bio: 'General physician providing comprehensive adult diagnostics, preventive screenings, and chronic care.',
      availabilitySchedule: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
    {
      doctorId: 'doc-6',
      name: 'Dr. Vikram Hegde',
      specialisation: 'Clinical Dermatology',
      departmentId: 'dept-derm',
      departmentName: 'Dermatology',
      assignedRoomId: 'rm-103',
      assignedRoomNumber: '103',
      floorId: 'floor-1',
      avatarInitials: 'VH',
      experienceYears: 7,
      bio: 'Dermatologist covering allergic skin conditions, eczema, and outpatient dermatologic procedures.',
      availabilitySchedule: { days: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
    {
      doctorId: 'doc-7',
      name: 'Dr. Sneha Deshpande',
      specialisation: 'Paediatric & Adolescent Medicine',
      departmentId: 'dept-paed',
      departmentName: 'Paediatrics',
      assignedRoomId: 'rm-104',
      assignedRoomNumber: '104',
      floorId: 'floor-1',
      avatarInitials: 'SD',
      experienceYears: 8,
      bio: 'Paediatrician providing child wellness checks, respiratory care, and vaccination clinics.',
      availabilitySchedule: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
    {
      doctorId: 'doc-8',
      name: 'Dr. Arjun Nair',
      specialisation: 'Otolaryngology (ENT)',
      departmentId: 'dept-ent',
      departmentName: 'ENT',
      assignedRoomId: 'rm-105',
      assignedRoomNumber: '105',
      floorId: 'floor-1',
      avatarInitials: 'AN',
      experienceYears: 9,
      bio: 'ENT specialist treating sinus disorders, airway allergies, and audiological evaluations.',
      availabilitySchedule: { days: ['Mon', 'Tue', 'Thu', 'Fri', 'Sat'], slots: stdSlots },
      isAvailable: true,
      isDemo: true,
    },
  ]
}

function buildInitialAppointments() {
  const today = new Date().toISOString().slice(0, 10)
  return [
    {
      appointmentId: 'APT-9001',
      patientId: 'pat-1',
      patientName: 'Aarav Sharma',
      doctorId: 'doc-1',
      doctorName: 'Dr. Priya Nair',
      departmentId: 'dept-pulm',
      departmentName: 'Pulmonology',
      roomId: 'rm-202',
      roomNumber: '202',
      floorId: 'floor-2',
      floorName: 'Second Floor',
      appointmentDate: today,
      startTime: '09:30 AM',
      endTime: '10:00 AM',
      reason: 'Pulmonary Recovery Follow-Up (Demo)',
      status: 'scheduled',
      isDemo: true,
    },
    {
      appointmentId: 'APT-9002',
      patientId: 'pat-4',
      patientName: 'Sana Khan',
      doctorId: 'doc-1',
      doctorName: 'Dr. Priya Nair',
      departmentId: 'dept-pulm',
      departmentName: 'Pulmonology',
      roomId: 'rm-202',
      roomNumber: '202',
      floorId: 'floor-2',
      floorName: 'Second Floor',
      appointmentDate: today,
      startTime: '10:30 AM',
      endTime: '11:00 AM',
      reason: 'Asthma Spirometry Review (Demo)',
      status: 'checked_in',
      isDemo: true,
    },
    {
      appointmentId: 'APT-9003',
      patientId: 'pat-3',
      patientName: 'Raghavendra Bhat',
      doctorId: 'doc-2',
      doctorName: 'Dr. Rohan Kulkarni',
      departmentId: 'dept-card',
      departmentName: 'Cardiology',
      roomId: 'rm-203',
      roomNumber: '203',
      floorId: 'floor-2',
      floorName: 'Second Floor',
      appointmentDate: today,
      startTime: '02:00 PM',
      endTime: '02:30 PM',
      reason: 'Cardiac Telemetry Assessment (Demo)',
      status: 'scheduled',
      isDemo: true,
    },
  ]
}

export async function seedHospitalData() {
  const floors = buildInitialFloors()
  const departments = buildInitialDepartments()
  const rooms = buildInitialRooms()
  const doctors = buildInitialDoctors()
  const appointments = buildInitialAppointments()
  const navNodes = buildInitialNavNodes()

  if (isDatabaseConnected()) {
    const floorCount = await HospitalFloorModel.countDocuments()
    if (floorCount === 0) {
      await HospitalFloorModel.insertMany(floors)
      await HospitalDepartmentModel.insertMany(departments)
      await HospitalRoomModel.insertMany(rooms)
      await DoctorProfileModel.insertMany(doctors)
      await HospitalAppointmentModel.insertMany(appointments)
      await NavigationNodeModel.insertMany(navNodes)
      console.info('[CarePulse 3D Hospital] Seeded 4-floor hospital layout, doctors, appointments, and navigation graph into MongoDB.')
    }
    return
  }

  if (memFloors.size === 0) {
    floors.forEach((f) => memFloors.set(f.floorId, f))
    departments.forEach((d) => memDepartments.set(d.departmentId, d))
    rooms.forEach((r) => memRooms.set(r.roomId, r))
    doctors.forEach((d) => memDoctors.set(d.doctorId, d))
    appointments.forEach((a) => memAppointments.set(a.appointmentId, a))
    navNodes.forEach((n) => memNavNodes.set(n.nodeId, n))
  }
}

// ---------- Floors / Departments / Rooms ----------
export async function listFloors() {
  if (isDatabaseConnected()) {
    return (await HospitalFloorModel.find({}).sort({ floorNumber: 1 }).lean()).map(norm)
  }
  return Array.from(memFloors.values()).sort((a, b) => a.floorNumber - b.floorNumber)
}

export async function getFloor(floorId) {
  if (isDatabaseConnected()) return norm(await HospitalFloorModel.findOne({ floorId }).lean())
  return memFloors.get(floorId) || null
}

export async function listDepartments() {
  if (isDatabaseConnected()) {
    return (await HospitalDepartmentModel.find({}).sort({ floorNumber: 1, departmentName: 1 }).lean()).map(norm)
  }
  return Array.from(memDepartments.values())
}

export async function upsertDepartment(dept) {
  if (isDatabaseConnected()) {
    return norm(
      await HospitalDepartmentModel.findOneAndUpdate(
        { departmentId: dept.departmentId },
        { $set: dept },
        { new: true, upsert: true },
      ).lean(),
    )
  }
  memDepartments.set(dept.departmentId, dept)
  return dept
}

export async function listRooms(filter = {}) {
  if (isDatabaseConnected()) {
    return (await HospitalRoomModel.find(filter).sort({ floorNumber: 1, roomNumber: 1 }).lean()).map(norm)
  }
  return Array.from(memRooms.values()).filter((r) =>
    Object.entries(filter).every(([k, v]) => r[k] === v),
  )
}

export async function getRoom(roomId) {
  if (isDatabaseConnected()) return norm(await HospitalRoomModel.findOne({ roomId }).lean())
  return memRooms.get(roomId) || null
}

export async function createRoom(room) {
  if (isDatabaseConnected()) return norm(await HospitalRoomModel.create(room))
  memRooms.set(room.roomId, room)
  return room
}

export async function updateRoom(roomId, patch) {
  if (isDatabaseConnected()) {
    return norm(await HospitalRoomModel.findOneAndUpdate({ roomId }, { $set: patch }, { new: true }).lean())
  }
  const cur = memRooms.get(roomId)
  if (!cur) return null
  const updated = { ...cur, ...patch }
  memRooms.set(roomId, updated)
  return updated
}

// ---------- Doctors ----------
export async function listDoctors(filter = {}) {
  if (isDatabaseConnected()) {
    return (await DoctorProfileModel.find(filter).sort({ name: 1 }).lean()).map(norm)
  }
  return Array.from(memDoctors.values()).filter((d) =>
    Object.entries(filter).every(([k, v]) => d[k] === v),
  )
}

export async function getDoctor(doctorId) {
  if (isDatabaseConnected()) return norm(await DoctorProfileModel.findOne({ doctorId }).lean())
  return memDoctors.get(doctorId) || null
}

export async function createDoctor(doc) {
  if (isDatabaseConnected()) return norm(await DoctorProfileModel.create(doc))
  memDoctors.set(doc.doctorId, doc)
  return doc
}

export async function updateDoctor(doctorId, patch) {
  if (isDatabaseConnected()) {
    return norm(await DoctorProfileModel.findOneAndUpdate({ doctorId }, { $set: patch }, { new: true }).lean())
  }
  const cur = memDoctors.get(doctorId)
  if (!cur) return null
  const updated = { ...cur, ...patch }
  memDoctors.set(doctorId, updated)
  return updated
}

// ---------- Appointments ----------
export async function listAppointments(filter = {}) {
  if (isDatabaseConnected()) {
    return (
      await HospitalAppointmentModel.find(filter).sort({ appointmentDate: 1, startTime: 1 }).lean()
    ).map(norm)
  }
  return Array.from(memAppointments.values()).filter((a) =>
    Object.entries(filter).every(([k, v]) => a[k] === v),
  )
}

export async function getAppointment(appointmentId) {
  if (isDatabaseConnected()) {
    return norm(await HospitalAppointmentModel.findOne({ appointmentId }).lean())
  }
  return memAppointments.get(appointmentId) || null
}

export async function findBookedSlot(doctorId, appointmentDate, startTime) {
  if (isDatabaseConnected()) {
    return norm(
      await HospitalAppointmentModel.findOne({
        doctorId,
        appointmentDate,
        startTime,
        status: { $ne: 'cancelled' },
      }).lean(),
    )
  }
  return (
    Array.from(memAppointments.values()).find(
      (a) =>
        a.doctorId === doctorId &&
        a.appointmentDate === appointmentDate &&
        a.startTime === startTime &&
        a.status !== 'cancelled',
    ) || null
  )
}

export async function createAppointment(data) {
  if (isDatabaseConnected()) return norm(await HospitalAppointmentModel.create(data))
  memAppointments.set(data.appointmentId, data)
  return data
}

export async function updateAppointment(appointmentId, patch) {
  if (isDatabaseConnected()) {
    return norm(
      await HospitalAppointmentModel.findOneAndUpdate(
        { appointmentId },
        { $set: patch },
        { new: true },
      ).lean(),
    )
  }
  const cur = memAppointments.get(appointmentId)
  if (!cur) return null
  const updated = { ...cur, ...patch }
  memAppointments.set(appointmentId, updated)
  return updated
}

// ---------- Navigation Nodes ----------
export async function listNavNodes() {
  if (isDatabaseConnected()) {
    return (await NavigationNodeModel.find({}).lean()).map(norm)
  }
  return Array.from(memNavNodes.values())
}

// ---------- Visitor Sharing & Checkpoints ----------
export async function createVisitorShare(share) {
  if (isDatabaseConnected()) return norm(await VisitorShareModel.create(share))
  const item = { ...share, id: `vshare-${Date.now()}`, createdAt: new Date() }
  memShares.set(share.tokenHash, item)
  return item
}

export async function findVisitorShareByHash(tokenHash) {
  if (isDatabaseConnected()) return norm(await VisitorShareModel.findOne({ tokenHash }).lean())
  return memShares.get(tokenHash) || null
}

export async function listVisitorSharesByPatient(patientId) {
  if (isDatabaseConnected()) {
    return (await VisitorShareModel.find({ patientId }).sort({ createdAt: -1 }).lean()).map(norm)
  }
  return Array.from(memShares.values())
    .filter((s) => s.patientId === patientId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function revokeVisitorShareByHash(tokenHash) {
  if (isDatabaseConnected()) {
    return norm(
      await VisitorShareModel.findOneAndUpdate(
        { tokenHash },
        { $set: { revokedAt: new Date() } },
        { new: true },
      ).lean(),
    )
  }
  const cur = memShares.get(tokenHash)
  if (!cur) return null
  const updated = { ...cur, revokedAt: new Date() }
  memShares.set(tokenHash, updated)
  return updated
}

export async function saveVisitorCheckpoint(cp) {
  if (isDatabaseConnected()) return norm(await VisitorCheckpointModel.create(cp))
  const item = { ...cp, id: `vcp-${Date.now()}` }
  memCheckpoints.unshift(item)
  return item
}

export async function getLatestCheckpointForShare(visitorShareId) {
  if (isDatabaseConnected()) {
    return norm(
      await VisitorCheckpointModel.findOne({ visitorShareId }).sort({ recordedAt: -1 }).lean(),
    )
  }
  return memCheckpoints.find((c) => c.visitorShareId === visitorShareId) || null
}

export async function listActiveVisitorLocationsForEmergency() {
  const now = Date.now()
  let activeShares = []
  if (isDatabaseConnected()) {
    activeShares = (
      await VisitorShareModel.find({
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      })
        .sort({ createdAt: -1 })
        .limit(25)
        .lean()
    ).map(norm)
  } else {
    activeShares = Array.from(memShares.values()).filter(
      (s) => !s.revokedAt && new Date(s.expiresAt).getTime() > now,
    )
  }

  return Promise.all(
    activeShares.map(async (s) => {
      const shareId = String(s.id || s._id)
      const cp = await getLatestCheckpointForShare(shareId)
      const recordedMs = cp?.recordedAt ? new Date(cp.recordedAt).getTime() : null
      const ageMinutes = recordedMs ? Math.round((now - recordedMs) / 60000) : null
      return {
        shareId,
        passLabel: s.patientDisplayLabel,
        assignedRoomNumber: s.roomNumber,
        assignedRoomName: s.roomName,
        floorName: s.floorName,
        departmentName: s.departmentName,
        lastCheckpointLabel: cp?.sharingStatus === 'active' ? cp.checkpointLabel : null,
        lastCheckpointFloorId: cp?.sharingStatus === 'active' ? cp.floorId : null,
        recordedAt: cp?.recordedAt || s.createdAt,
        ageMinutes,
        isStale: ageMinutes === null || ageMinutes > 15,
        locationNotice: 'Assigned room / last QR scan checkpoint only — not live continuous tracking.',
      }
    }),
  )
}
