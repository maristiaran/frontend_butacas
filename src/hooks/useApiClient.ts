import { InMemoryApiClient } from '../types/api'

let sharedClient: InMemoryApiClient | null = null

export function useApiClient() {
  if (!sharedClient) {
    sharedClient = new InMemoryApiClient()
  }

  return sharedClient
}
