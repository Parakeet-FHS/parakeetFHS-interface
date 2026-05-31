import type {
  AuthUser,
  ID,
  AuthReturn,
  BasicReturn,
  NodeContent,
  FileItem,
  FolderItem,
} from '../types/domain'

export type UploadInput = {
  name: string
  sizeBytes: number
  mimeType: string
  folderId: ID | null
}

export type LoginInfo = {
  accessToken: string
  tokenExp: number
  user: AuthUser
}

export interface AuthService {
  login(email: string, pass: string): Promise<AuthReturn>
  refresh(): Promise<AuthReturn>
  logout(): Promise<BasicReturn>
  logoutAll(): Promise<BasicReturn>
}

export interface FileService {
  listTrash(): Promise<FileItem[]>
  upload(input: UploadInput): Promise<FileItem>
  // rename(fileId: ID, newName: string): Promise<FileItem>
  // move(fileId: ID, targetFolderId: ID | null): Promise<FileItem>
  delete(fileId: ID): Promise<void>
  restore(fileId: ID): Promise<void>
  purge(fileId: ID): Promise<void>
}

export interface FolderService {
  content(id: string): Promise<NodeContent>
  listTrash(): Promise<FolderItem[]>
  create(name: string, parentId: ID | null): Promise<BasicReturn>
  // rename(folderId: ID, newName: string): Promise<FolderItem>
  // move(folderId: ID, targetParentId: ID | null): Promise<FolderItem>
  delete(folderId: ID): Promise<void>
  restore(folderId: ID): Promise<void>
  purge(folderId: ID): Promise<void>
}

export interface ApiServices {
  auth: AuthService
  files: FileService
  folders: FolderService
}
