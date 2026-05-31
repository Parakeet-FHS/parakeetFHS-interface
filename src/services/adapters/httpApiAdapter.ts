import type {
  ApiServices,
  AuthService,
  FileService,
  FolderService,
} from '../contracts'
import type {
  ApiResponse,
  ID,
  AuthReturn,
  BasicReturn,
  NodeContentReturn,
  NodeContent,
  FileItem,
  FolderItem,
} from '../../types/domain'

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | Record<string, unknown>
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isApiResponse<T>(value: unknown): value is ApiResponse<T> {
  if (!isObject(value) || !('success' in value)) return false
  return typeof value.success === 'boolean'
}

class HttpApiAdapter implements ApiServices {
  private readonly baseUrl: string
  private sessionToken = ''
  // private exp_time: number

  public readonly auth: AuthService
  public readonly files: FileService
  public readonly folders: FolderService

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
    this.auth = {
      login: async (email: string, pass: string): Promise<AuthReturn> => {
        const response = await this.requestApi<AuthReturn>('/auth/login', {
          method: 'POST',
          body: { email, pass },
        })

        if (!response.success) {
          throw new Error(response.error.message)
        }

        this.sessionToken = response.data.accessToken

        return response
      },
      refresh: async (): Promise<AuthReturn> => {
        const response = await this.requestApi<AuthReturn>('/auth/refresh', {
          method: 'POST',
        })

        if (response.success) {
          this.sessionToken = response.data.accessToken
        }

        return response
      },
      logout: async (): Promise<BasicReturn> => {
        return await this.request<BasicReturn>('/auth/logout', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },
      logoutAll: async (): Promise<BasicReturn> => {
        return await this.request<BasicReturn>('/auth/logout-all', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },
    }

    this.folders = {
      content: async (id: string): Promise<NodeContent> => {
        const response = await this.request<NodeContentReturn>(
          `/nodes/${id}/content`,
          {
            headers: {
              Authorization: `Bearer ${this.sessionToken}`,
            },
          }
        )

        if (!response.success) {
          throw new Error(response.error.message)
        }

        return response.data.nodes
      },

      create: async (
        name: string,
        parentId: ID | null
      ): Promise<BasicReturn> => {
        return this.request<BasicReturn>('/folders', {
          method: 'POST',
          body: { name, parentId: parentId ?? undefined },
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      listTrash: async (): Promise<FolderItem[]> => {
        return this.request<FolderItem[]>('/folders/trash', {
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      delete: async (folderId: ID): Promise<void> => {
        await this.request<BasicReturn>(`/folders/${folderId}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      restore: async (folderId: ID): Promise<void> => {
        await this.request<BasicReturn>(`/folders/${folderId}/restore`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      purge: async (folderId: ID): Promise<void> => {
        await this.request<BasicReturn>(`/folders/${folderId}/purge`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },
    }

    this.files = {
      listTrash: async (): Promise<FileItem[]> => {
        return this.request<FileItem[]>('/files/trash', {
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      upload: async (input): Promise<FileItem> => {
        return this.request<FileItem>('/files', {
          method: 'POST',
          body: input,
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      delete: async (fileId: ID): Promise<void> => {
        await this.request<BasicReturn>(`/files/${fileId}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      restore: async (fileId: ID): Promise<void> => {
        await this.request<BasicReturn>(`/files/${fileId}/restore`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },

      purge: async (fileId: ID): Promise<void> => {
        await this.request<BasicReturn>(`/files/${fileId}/purge`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.sessionToken}`,
          },
        })
      },
    }
  }

  private async request<T>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`
    const headers = new Headers(options.headers)

    let body: BodyInit | undefined
    if (options.body instanceof FormData) {
      body = options.body
    } else if (isObject(options.body)) {
      headers.set('Content-Type', 'application/json')
      body = JSON.stringify(options.body)
    } else {
      body = options.body
    }

    const response = await fetch(url, {
      ...options,
      headers,
      body,
      credentials: 'include',
    })

    const text = await response.text()
    const payload = text ? (JSON.parse(text) as unknown) : undefined

    if (!response.ok) {
      if (isApiResponse<unknown>(payload) && !payload.success) {
        throw new Error(payload.error.message)
      }

      if (isObject(payload) && typeof payload.message === 'string') {
        throw new Error(payload.message)
      }

      throw new Error(`HTTP ${response.status}`)
    }

    if (typeof payload === 'undefined') {
      return undefined as T
    }

    return payload as T
  }

  private async requestApi<T>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(path, options)
  }
}

export { HttpApiAdapter as CreateHttpApiServices }
