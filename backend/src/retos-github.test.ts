import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

const { clase, conSesion, limpiar } = usuariosDeTest('test-retos-github.dawhub')
beforeAll(limpiar)
afterAll(() => { vi.restoreAllMocks(); return limpiar() })

describe('actividad de GitHub en los retos', () => {
  it('cuenta los commits del reto de cada equipo con repo público; un repo privado da un aviso', async () => {
    const pedidas: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url)
      pedidas.push(u)
      if (u.includes('/repos/equipo/privado/')) return new Response('{}', { status: 404 })
      return new Response(JSON.stringify([
        { commit: { message: 'feat: votos\n\ncuerpo', author: { name: 'Ana', date: '2026-12-05T10:00:00Z' } }, author: { login: 'ana-dev' } },
        { commit: { message: 'primer commit', author: { name: 'Beto', date: '2026-12-04T10:00:00Z' } }, author: null },
      ]))
    })
    const profe = await conSesion('profesor')
    const alumno = await conSesion('alumno')
    const reto = await prisma.reto.create({
      data: {
        titulo: 'Hackathon', descripcionMd: 'x', inicio: new Date(Date.now() - 86_400_000), fin: new Date(Date.now() + 86_400_000), claseId: (await clase()).id, creadoPorId: profe.u.id,
        equipos: { create: [{ nombre: 'Con repo', repoUrl: 'https://github.com/equipo/app.git' }, { nombre: 'Privado', repoUrl: 'https://github.com/equipo/privado' }, { nombre: 'Sin repo' }, { nombre: 'GitLab', repoUrl: 'https://gitlab.com/x/y' }] },
      },
    })
    const act = (await alumno.agent.get(`/api/retos/${reto.id}/actividad`).expect(200)).body
    expect(act).toHaveLength(2) // solo los de GitHub
    expect(act.find((a: any) => a.repo === 'equipo/app')).toMatchObject({ commits: 2, ultimo: { mensaje: 'feat: votos', autor: 'ana-dev' }, autores: ['ana-dev', 'Beto'] })
    expect(act.find((a: any) => a.repo === 'equipo/privado').error).toContain('privado')
    expect(pedidas[0]).toMatch(/\/repos\/equipo\/app\/commits\?since=.+&until=.+&per_page=100$/) // solo lo de durante el reto

    await (await conSesion('alumno', { fuera: true })).agent.get(`/api/retos/${reto.id}/actividad`).expect(403) // sin clase
  })
})
