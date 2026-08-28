import { FetchApiClient } from '../api/FetchApiClient'

let sharedClient: FetchApiClient | null = null

export function useApiClient() {
  if (!sharedClient) {
    sharedClient = new FetchApiClient()
  }

  return sharedClient
}
