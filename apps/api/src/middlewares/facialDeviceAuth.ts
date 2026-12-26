import type { FastifyReply, FastifyRequest } from 'fastify'
import { authenticateDeviceService } from '../modules/facial/facial.service'
import type { FacialAttendanceMode } from '../db/schema/facial'

export type FacialDeviceContext = {
  id: string
  schoolId: string
  name: string
  timezone: string
  attendanceMode: FacialAttendanceMode
}

declare module 'fastify' {
  interface FastifyRequest {
    facialDevice?: FacialDeviceContext
  }
}

export async function authenticateFacialDevice(request: FastifyRequest, reply: FastifyReply) {
  const header = request.headers['x-device-token']
  let token = typeof header === 'string' ? header.trim() : ''
  if (!token) {
    const authorization = request.headers.authorization
    if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
      token = authorization.slice('Bearer '.length).trim()
    }
  }
  if (!token) {
    return reply.status(401).send({ message: 'Informe o token do dispositivo.' })
  }
  const device = await authenticateDeviceService(token)
  if (!device) {
    return reply.status(401).send({ message: 'Dispositivo inválido, revogado ou reconhecimento facial desativado para a escola.' })
  }
  request.facialDevice = device
}
