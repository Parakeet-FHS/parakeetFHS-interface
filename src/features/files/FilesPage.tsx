import {
  Alert,
  Button,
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
  return isValidUUID(node.name) ? '' : node.name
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
  const [newFileName, setNewFileName] = useState('')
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
    } catch {
      setAncestors([])
      setError('Failed to load file manager data.')
    }
  }, [currentFolderId, rootFolderId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  async function createFolder() {
    if (!newFolderName.trim() || !currentFolderId) return
    await apiClient.folders.create(newFolderName.trim(), currentFolderId)
    setNewFolderName('')
    await load()
  }

  async function uploadFile() {
    if (!newFileName.trim() || !currentFolderId) return
    await apiClient.files.upload({
      name: newFileName.trim(),
      sizeBytes: Math.floor(Math.random() * 900_000) + 50_000,
      mimeType: 'application/octet-stream',
      folderId: currentFolderId,
    })
    setNewFileName('')
    await load()
  }

  function goToFolder(nextFolderId: ID) {
    if (nextFolderId === rootFolderId) {
      navigate('/files')
      return
    }

    navigate(`/files/${nextFolderId}`)
  }

  return (
    <Stack>
      {error ? <Alert color="red">{error}</Alert> : null}
      {currentNode ? (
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
      ) : null}

      <Group grow>
        <Paper withBorder p="md">
          <Stack>
            <Text fw={600}>Create folder</Text>
            <TextInput
              placeholder="Invoices"
              value={newFolderName}
              onChange={e => setNewFolderName(e.currentTarget.value)}
            />
            <Button onClick={() => void createFolder()}>Add folder</Button>
          </Stack>
        </Paper>
        <Paper withBorder p="md">
          <Stack>
            <Text fw={600}>Quick upload</Text>
            <TextInput
              placeholder="contract.pdf"
              value={newFileName}
              onChange={e => setNewFileName(e.currentTarget.value)}
            />
            <Button onClick={() => void uploadFile()}>Add file</Button>
          </Stack>
        </Paper>
      </Group>

      <Paper withBorder p="md">
        <Title order={4} mb="sm">
          Folders
        </Title>
        <Group>
          {folders.length === 0 ? (
            <Text c="dimmed">No folders in this location.</Text>
          ) : null}
          {folders.map(folder => (
            <Button
              key={folder.id}
              variant="light"
              onClick={() => goToFolder(folder.id)}>
              {folder.name}
            </Button>
          ))}
        </Group>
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
                  <Text c="dimmed">No files in this location.</Text>
                </Table.Td>
              </Table.Tr>
            ) : null}
            {files.map(file => (
              <Table.Tr key={file.id}>
                <Table.Td>{file.name}</Table.Td>
                <Table.Td>{prettySize(file.byteSize ?? 0)}</Table.Td>
                <Table.Td>
                  <Group>
                    <Button
                      size="xs"
                      color="red"
                      variant="light"
                      onClick={() =>
                        void apiClient.files.delete(file.id).then(load)
                      }>
                      Move to trash
                    </Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </Stack>
  )
}
