import {
  Alert,
  Button,
  FileInput,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiClient } from '../../services/client'
import type { ID, Node } from '../../types/domain'
import { useAuth } from '../auth/AuthContext'

function prettySize(bytes: number): string {
  const mb = bytes / (1024 * 1024)
  if (mb < 1) return `${(bytes / 1024).toFixed(1)} KB`
  return `${mb.toFixed(1)} MB`
}

function isValidUUID(uuid: string): boolean {
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidPattern.test(uuid)
}

function displayFolderName(node: Node): string {
  return isValidUUID(node.name) ? 'Root' : node.name
}

function withZipExtension(name: string): string {
  return name.toLowerCase().endsWith('.zip') ? name : `${name}.zip`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

async function loadAncestors(node: Node, rootFolderId: ID | null) {
  const ancestors: Node[] = []
  const visited = new Set<ID>([node.id])
  let parentId = node.parentId

  while (parentId && parentId !== rootFolderId && !visited.has(parentId)) {
    visited.add(parentId)
    const parentContent = await apiClient.folders.content(parentId)
    ancestors.unshift(parentContent.node)
    parentId = parentContent.node.parentId
  }

  return ancestors
}

export function FilesPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const { folderId: routeFolderId } = useParams()

  const rootFolderId = session?.user.rootDirId ?? null
  const currentFolderId = routeFolderId ?? rootFolderId
  const [currentNode, setCurrentNode] = useState<Node | null>(null)
  const [ancestors, setAncestors] = useState<Node[]>([])
  const [children, setChildren] = useState<Node[]>([])
  const [newFolderName, setNewFolderName] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [editingNode, setEditingNode] = useState<Node | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftParentId, setDraftParentId] = useState('')
  const [loading, setLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [downloadLoadingId, setDownloadLoadingId] = useState<string | null>(
    null
  )
  const [error, setError] = useState<string | null>(null)

  const folders = useMemo(
    () => children.filter(node => node.kind === 'dir'),
    [children]
  )
  const files = useMemo(
    () => children.filter(node => node.kind === 'file'),
    [children]
  )

  const load = useCallback(async (): Promise<void> => {
    if (!currentFolderId) return

    setLoading(true)
    try {
      const nodeContent = await apiClient.folders.content(currentFolderId)
      const breadcrumbAncestors = await loadAncestors(
        nodeContent.node,
        rootFolderId
      )
      setCurrentNode(nodeContent.node)
      setAncestors(breadcrumbAncestors)
      setChildren(nodeContent.children)
      setError(null)
    } catch (err) {
      setAncestors([])
      setChildren([])
      setError(err instanceof Error ? err.message : 'Failed to load files.')
    } finally {
      setLoading(false)
    }
  }, [currentFolderId, rootFolderId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  async function runAction(action: () => Promise<void>) {
    setActionLoading(true)
    setError(null)

    try {
      await action()
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setActionLoading(false)
    }
  }

  async function createFolder() {
    const name = newFolderName.trim()
    if (!name || !currentFolderId) return

    await runAction(async () => {
      await apiClient.folders.create(name, currentFolderId)
      setNewFolderName('')
    })
  }

  async function uploadFiles() {
    if (selectedFiles.length === 0 || !currentFolderId) return

    await runAction(async () => {
      await apiClient.files.upload({
        files: selectedFiles,
        parentId: currentFolderId,
      })
      setSelectedFiles([])
    })
  }

  async function renameNode() {
    if (!editingNode || !draftName.trim()) return

    await runAction(async () => {
      await apiClient.nodes.rename(editingNode.id, draftName.trim())
      setEditingNode(null)
    })
  }

  async function moveNode() {
    if (!editingNode || !draftParentId.trim()) return

    await runAction(async () => {
      await apiClient.nodes.move(editingNode.id, draftParentId.trim())
      setEditingNode(null)
    })
  }

  function startEditing(node: Node) {
    setEditingNode(node)
    setDraftName(node.name)
    setDraftParentId(node.parentId ?? '')
  }

  function goToFolder(nextFolderId: ID) {
    if (nextFolderId === rootFolderId) {
      navigate('/files')
      return
    }

    navigate(`/files/${nextFolderId}`)
  }

  async function runDownload(
    loadingId: string,
    action: () => Promise<void>
  ) {
    setDownloadLoadingId(loadingId)
    setError(null)

    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.')
    } finally {
      setDownloadLoadingId(null)
    }
  }

  async function downloadNode(node: Node) {
    const fallbackBaseName =
      node.kind === 'dir' ? displayFolderName(node) : node.name
    const fallbackName =
      node.kind === 'dir' ? withZipExtension(fallbackBaseName) : fallbackBaseName

    await runDownload(node.id, async () => {
      const result = await apiClient.downloads.node(node.id, fallbackName)
      downloadBlob(result.blob, result.filename)
    })
  }

  async function downloadCurrentArchive() {
    if (!currentNode || children.length === 0) return

    await runDownload('current-archive', async () => {
      const result = await apiClient.downloads.archive(
        children.map(node => node.id),
        withZipExtension(`${displayFolderName(currentNode)} archive`)
      )
      downloadBlob(result.blob, result.filename)
    })
  }

  function renderActions(node: Node) {
    return (
      <Group gap="xs">
        <Button
          size="xs"
          variant="light"
          onClick={() => void downloadNode(node)}
          loading={downloadLoadingId === node.id}
          disabled={
            actionLoading ||
            (downloadLoadingId !== null && downloadLoadingId !== node.id)
          }>
          Download
        </Button>
        <Button
          size="xs"
          variant="light"
          onClick={() => startEditing(node)}
          disabled={actionLoading || downloadLoadingId !== null}>
          Edit
        </Button>
        <Button
          size="xs"
          color="red"
          variant="light"
          onClick={() => void runAction(() => apiClient.nodes.delete(node.id))}
          disabled={actionLoading || downloadLoadingId !== null}>
          Move to trash
        </Button>
      </Group>
    )
  }

  return (
    <Stack>
      {error ? <Alert color="red">{error}</Alert> : null}
      {currentNode ? (
        <Group justify="space-between" align="center">
          <Group gap="xs">
            <Button
              size="compact-sm"
              variant="subtle"
              onClick={() => navigate('/files')}>
              /
            </Button>
            {ancestors.map((folder, index) => (
              <Fragment key={folder.id}>
                {index > 0 ? <Text c="dimmed">/</Text> : null}
                <Button
                  size="compact-sm"
                  variant="subtle"
                  onClick={() => goToFolder(folder.id)}>
                  {displayFolderName(folder)}
                </Button>
              </Fragment>
            ))}
            {currentNode.id !== rootFolderId ? (
              <>
                {ancestors.length > 0 ? <Text c="dimmed">/</Text> : null}
                <Text fw={700} fs="italic">
                  {displayFolderName(currentNode)}
                </Text>
              </>
            ) : null}
          </Group>
          <Group gap="xs">
            <Button
              size="xs"
              variant="light"
              onClick={() => void downloadNode(currentNode)}
              loading={downloadLoadingId === currentNode.id}
              disabled={
                actionLoading ||
                (downloadLoadingId !== null &&
                  downloadLoadingId !== currentNode.id)
              }>
              Download folder
            </Button>
            <Button
              size="xs"
              variant="light"
              onClick={() => void downloadCurrentArchive()}
              loading={downloadLoadingId === 'current-archive'}
              disabled={
                actionLoading ||
                (downloadLoadingId !== null &&
                  downloadLoadingId !== 'current-archive') ||
                children.length === 0
              }>
              Download all here
            </Button>
          </Group>
        </Group>
      ) : null}

      <Group align="stretch" grow>
        <Paper withBorder p="md">
          <Stack>
            <Text fw={600}>Create folder</Text>
            <TextInput
              placeholder="Invoices"
              value={newFolderName}
              onChange={e => setNewFolderName(e.currentTarget.value)}
            />
            <Button
              onClick={() => void createFolder()}
              loading={actionLoading}
              disabled={!newFolderName.trim()}>
              Add folder
            </Button>
          </Stack>
        </Paper>
        <Paper withBorder p="md">
          <Stack>
            <Text fw={600}>Upload files</Text>
            <FileInput
              multiple
              clearable
              value={selectedFiles}
              onChange={setSelectedFiles}
              placeholder="Choose files"
            />
            <Button
              onClick={() => void uploadFiles()}
              loading={actionLoading}
              disabled={selectedFiles.length === 0}>
              Upload
            </Button>
          </Stack>
        </Paper>
      </Group>

      {editingNode ? (
        <Paper withBorder p="md">
          <Stack>
            <Group justify="space-between">
              <Title order={4}>Edit {editingNode.kind}</Title>
              <Button
                size="xs"
                variant="subtle"
                onClick={() => setEditingNode(null)}>
                Cancel
              </Button>
            </Group>
            <Group align="end" grow>
              <TextInput
                label="Name"
                value={draftName}
                onChange={e => setDraftName(e.currentTarget.value)}
              />
              <Button
                onClick={() => void renameNode()}
                loading={actionLoading}
                disabled={!draftName.trim()}>
                Rename
              </Button>
            </Group>
            <Group align="end" grow>
              <TextInput
                label="Target folder id"
                value={draftParentId}
                onChange={e => setDraftParentId(e.currentTarget.value)}
              />
              <Button
                onClick={() => void moveNode()}
                loading={actionLoading}
                disabled={!draftParentId.trim()}>
                Move
              </Button>
            </Group>
          </Stack>
        </Paper>
      ) : null}

      <Paper withBorder p="md">
        <Title order={4} mb="sm">
          Folders
        </Title>
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Created</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {folders.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={3}>
                  <Text c="dimmed">
                    {loading ? 'Loading folders...' : 'No folders here.'}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ) : null}
            {folders.map(folder => (
              <Table.Tr key={folder.id}>
                <Table.Td>
                  <Button
                    size="compact-sm"
                    variant="subtle"
                    onClick={() => goToFolder(folder.id)}>
                    {folder.name}
                  </Button>
                </Table.Td>
                <Table.Td>{folder.createdAt}</Table.Td>
                <Table.Td>{renderActions(folder)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      <Paper withBorder p="md">
        <Title order={4} mb="sm">
          Files
        </Title>
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Size</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {files.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={3}>
                  <Text c="dimmed">
                    {loading ? 'Loading files...' : 'No files here.'}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ) : null}
            {files.map(file => (
              <Table.Tr key={file.id}>
                <Table.Td>{file.name}</Table.Td>
                <Table.Td>{prettySize(file.byteSize ?? 0)}</Table.Td>
                <Table.Td>{renderActions(file)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </Stack>
  )
}
