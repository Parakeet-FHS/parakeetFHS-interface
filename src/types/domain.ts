import type { LoginInfo } from '../services/contracts'

export type ID = string
export type NodeKind = 'file' | 'dir'

export type AuthUser = {
  id: ID
  email: string
  status: string
  rootDirId: string
  loginAttempts: number
}

export type Node = {
  id: string
  parentId: string | null
  kind: NodeKind
  name: string
  byteSize: number | null
  mimeType: string | null
  createdAt: string
  updatedAt: string
}

export type NodeContent = {
  node: Node
  children: Node[]
}

export type FileItem = Node & {
  kind: 'file'
  trashedAt?: string
}

export type FolderItem = Node & {
  kind: 'dir'
  trashedAt?: string
}

export type ApiResponse<T> =
  | {
      success: true
      data: T
      error?: never
    }
  | {
      success: false
      data?: never
      error: {
        code: number | string
        message: string
      }
    }

export type Message = { message: string }
export type BasicReturn = ApiResponse<Message>

export type AuthReturn = ApiResponse<Message & LoginInfo>
export type NodeContentReturn = ApiResponse<Message & { nodes: NodeContent }>
export type NodeReturn = ApiResponse<Message & { node: { node: Node } }>
export type NodeChildrenReturn = ApiResponse<
  Message & { children: { children: Node[] } }
>
export type TrashedNode = Node & {
  deletedAt: string
}
export type TrashReturn = ApiResponse<
  Message & { nodes: { nodes: TrashedNode[] } }
>
