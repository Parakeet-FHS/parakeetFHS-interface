import type {
  ApiServices,
  AuthService,
  DownloadResult,
  DownloadService,
  FileService,
  FolderService,
  NodeService,
} from '../contracts'
import type {
  ApiResponse,
  ID,
  AuthReturn,
  BasicReturn,
  NodeReturn,
  NodeChildrenReturn,
  NodeContentReturn,
  NodeContent,
  Node,
  TrashReturn,
  TrashedNode,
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

function getFilenameFromContentDisposition(
  contentDisposition: string | null
): string | null {
  if (!contentDisposition) return null

  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''))
  }

  const filenameMatch = contentDisposition.match(/filename="?([^";]+)"?/i)
  return filenameMatch?.[1]?.trim() ?? null
}

class HttpApiAdapter implements ApiServices {
  private readonly baseUrl: string
  private sessionToken = ''
  // private exp_time: number

  public readonly auth: AuthService
  public readonly files: FileService
  public readonly folders: FolderService
  public readonly nodes: NodeService
  public readonly downloads: DownloadService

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
      register: async (
        email: string,
        pass: string,
        confirmPass: string
      ): Promise<BasicReturn> => {
        return this.requestApi<BasicReturn>('/auth/register', {
          method: 'POST',
          body: { email, pass, confirmPass },
        })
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

    this.nodes = {
      get: async (id: ID): Promise<Node> => {
        const response = await this.request<NodeReturn>(`/nodes/${id}`, {
          headers: this.authHeaders(),
        })

        if (!response.success) {
          throw new Error(response.error.message)
        }

        return response.data.node.node
      },

      children: async (id: ID): Promise<Node[]> => {
        const response = await this.request<NodeChildrenReturn>(
          `/nodes/${id}/children`,
          {
            headers: this.authHeaders(),
          }
        )

        if (!response.success) {
          throw new Error(response.error.message)
        }

        return response.data.children.children
      },

      rename: async (id: ID, name: string): Promise<BasicReturn> => {
        return this.patchNode(id, { name })
      },

      move: async (id: ID, parentId: ID | null): Promise<BasicReturn> => {
        return this.patchNode(id, { parentId: parentId ?? '' })
      },

      delete: async (id: ID): Promise<void> => {
        await this.request<BasicReturn>(`/nodes/${id}`, {
          method: 'DELETE',
          headers: this.authHeaders(),
        })
      },

      restore: async (id: ID): Promise<void> => {
        await this.request<BasicReturn>(`/nodes/${id}/restore`, {
          method: 'POST',
          headers: this.authHeaders(),
        })
      },

      purge: async (id: ID): Promise<void> => {
        await this.request<BasicReturn>(`/nodes/${id}/permanent`, {
          method: 'DELETE',
          headers: this.authHeaders(),
        })
      },

      listTrash: async (): Promise<TrashedNode[]> => {
        const response = await this.request<TrashReturn>('/trash', {
          headers: this.authHeaders(),
        })

        if (!response.success) {
          throw new Error(response.error.message)
        }

        return response.data.nodes.nodes
      },
    }

    this.folders = {
      get: async (id: ID): Promise<Node> => {
        return this.nodes.get(id)
      },

      content: async (id: string): Promise<NodeContent> => {
        const response = await this.request<NodeContentReturn>(
          `/nodes/${id}/content`,
          {
            headers: this.authHeaders(),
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
          headers: this.authHeaders(),
        })
      },

      delete: async (folderId: ID): Promise<void> => {
        await this.nodes.delete(folderId)
      },

      restore: async (folderId: ID): Promise<void> => {
        await this.nodes.restore(folderId)
      },

      purge: async (folderId: ID): Promise<void> => {
        await this.nodes.purge(folderId)
      },
    }

    this.files = {
      upload: async (input): Promise<BasicReturn> => {
        const formData = new FormData()
        for (const file of input.files) {
          formData.append('files', file)
        }
        if (input.parentId) {
          formData.append('parentId', input.parentId)
        }

        return this.request<BasicReturn>('/files', {
          method: 'POST',
          body: formData,
          headers: this.authHeaders(),
        })
      },

      delete: async (fileId: ID): Promise<void> => {
        await this.nodes.delete(fileId)
      },

      restore: async (fileId: ID): Promise<void> => {
        await this.nodes.restore(fileId)
      },

      purge: async (fileId: ID): Promise<void> => {
        await this.nodes.purge(fileId)
      },
    }

    this.downloads = {
      node: async (
        id: ID,
        fallbackName: string
      ): Promise<DownloadResult> => {
        return this.requestBlob(`/nodes/${id}/download`, {
          headers: this.authHeaders(),
          fallbackName,
        })
      },

      archive: async (
        nodeIds: ID[],
        fallbackName: string
      ): Promise<DownloadResult> => {
        return this.requestBlob('/downloads/archive', {
          method: 'POST',
          body: { nodeIds },
          headers: this.authHeaders(),
          fallbackName,
        })
      },
    }
  }

  private authHeaders(): HeadersInit {
    return this.sessionToken
      ? { Authorization: `Bearer ${this.sessionToken}` }
      : {}
  }

  private async patchNode(
    id: ID,
    body: { name?: string; parentId?: string }
  ): Promise<BasicReturn> {
    const response = await this.request<NodeReturn>(`/nodes/${id}`, {
      method: 'PATCH',
      body,
      headers: this.authHeaders(),
    })

    if (!response.success) {
      throw new Error(response.error.message)
    }

    return response;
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

  private async requestBlob(
    path: string,
    options: RequestOptions & { fallbackName: string }
  ): Promise<DownloadResult> {
    const { fallbackName, ...fetchOptions } = options
    const url = `${this.baseUrl}${path}`
    const headers = new Headers(fetchOptions.headers)

    let body: BodyInit | undefined
    if (isObject(fetchOptions.body)) {
      headers.set('Content-Type', 'application/json')
      body = JSON.stringify(fetchOptions.body)
    } else {
      body = fetchOptions.body
    }

    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      body,
      credentials: 'include',
    })

    if (!response.ok) {
      const text = await response.text()

      if (text) {
        try {
          const payload = JSON.parse(text) as unknown
          if (isApiResponse<unknown>(payload) && !payload.success) {
            throw new Error(payload.error.message)
          }

          if (isObject(payload) && typeof payload.message === 'string') {
            throw new Error(payload.message)
          }
        } catch (err) {
          if (err instanceof Error && err.name !== 'SyntaxError') throw err
        }
      }

      throw new Error(`HTTP ${response.status}`)
    }

    const filename =
      getFilenameFromContentDisposition(
        response.headers.get('Content-Disposition')
      ) ?? fallbackName

    return {
      blob: await response.blob(),
      filename,
    }
  }

  private async requestApi<T>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(path, options)
  }
}

export { HttpApiAdapter as CreateHttpApiServices }
