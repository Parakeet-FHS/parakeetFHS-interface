import type {
  AuthUser,
  ID,
  AuthReturn,
  BasicReturn,
  NodeContent,
  Node,
  TrashedNode,
} from '../types/domain'

export type UploadInput = {
  files: File[]
  parentId: ID | null
}

export type LoginInfo = {
  accessToken: string
  tokenExp: number
  user: AuthUser
}

export type DownloadResult = {
  blob: Blob
  filename: string
}

export interface AuthService {
  login(email: string, pass: string): Promise<AuthReturn>
  register(
    email: string,
    pass: string,
    confirmPass: string
  ): Promise<BasicReturn>
  refresh(): Promise<AuthReturn>
  logout(): Promise<BasicReturn>
  logoutAll(): Promise<BasicReturn>
}

export interface FileService {
  upload(input: UploadInput): Promise<BasicReturn>
  delete(fileId: ID): Promise<void>
  restore(fileId: ID): Promise<void>
  purge(fileId: ID): Promise<void>
}

export interface FolderService {
  get(id: ID): Promise<Node>
  content(id: string): Promise<NodeContent>
  create(name: string, parentId: ID | null): Promise<BasicReturn>
  delete(folderId: ID): Promise<void>
  restore(folderId: ID): Promise<void>
  purge(folderId: ID): Promise<void>
}

export interface NodeService {
  get(id: ID): Promise<Node>
  children(id: ID): Promise<Node[]>
  rename(id: ID, name: string): Promise<BasicReturn>
  move(id: ID, parentId: ID | null): Promise<BasicReturn>
  delete(id: ID): Promise<void>
  restore(id: ID): Promise<void>
  purge(id: ID): Promise<void>
  listTrash(): Promise<TrashedNode[]>
}

export interface DownloadService {
  node(id: ID, fallbackName: string): Promise<DownloadResult>
  archive(nodeIds: ID[], fallbackName: string): Promise<DownloadResult>
}

export interface ApiServices {
  auth: AuthService
  files: FileService
  folders: FolderService
  nodes: NodeService
  downloads: DownloadService
}
