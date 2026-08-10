import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useApiClient } from './useApiClient'

describe('useApiClient', () => {
  it('compartes la misma instancia entre componentes', () => {
    const clients: unknown[] = []

    function ClientProbe({ label }: { label: string }) {
      const client = useApiClient()
      clients.push({ label, client })
      return null
    }

    render(
      <>
        <ClientProbe label="first" />
        <ClientProbe label="second" />
      </>,
    )

    expect(clients[0]).not.toBeUndefined()
    expect(clients[1]).not.toBeUndefined()
    expect((clients[0] as { client: unknown }).client).toBe((clients[1] as { client: unknown }).client)
  })
})
