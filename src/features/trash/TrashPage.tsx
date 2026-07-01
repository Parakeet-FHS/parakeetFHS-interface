import {
  Alert,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useEffect, useMemo, useState } from 'react'
import { apiClient } from '../../services/client'
import type { TrashedNode } from '../../types/domain'

export function TrashPage() {
  const [nodes, setNodes] = useState<TrashedNode[]>([])
  const [loading, setLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const folders = useMemo(
    () => nodes.filter(node => node.kind === 'dir'),
    [nodes]
  )
  const files = useMemo(
    () => nodes.filter(node => node.kind === 'file'),
    [nodes]
  )

  async function load() {
    setLoading(true)
    try {
      const trashedNodes = await apiClient.nodes.listTrash()
      setNodes(trashedNodes)
      setError(null)
    } catch (err) {
      setNodes([])
      setError(err instanceof Error ? err.message : 'Failed to load trash.')
    } finally {
      setLoading(false)
    }
  }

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

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [])

  function renderRows(items: TrashedNode[], emptyText: string) {
    return (
      <>
        {items.length === 0 ? (
          <Table.Tr>
            <Table.Td colSpan={3}>
              <Text c="dimmed">{loading ? 'Loading trash...' : emptyText}</Text>
            </Table.Td>
          </Table.Tr>
        ) : null}
        {items.map(node => (
          <Table.Tr key={node.id}>
            <Table.Td>{node.name}</Table.Td>
            <Table.Td>{node.deletedAt}</Table.Td>
            <Table.Td>
              <Group>
                <Button
                  size="xs"
                  variant="light"
                  onClick={() =>
                    void runAction(() => apiClient.nodes.restore(node.id))
                  }
                  disabled={actionLoading}>
                  Restore
                </Button>
                <Button
                  size="xs"
                  color="red"
                  variant="light"
                  onClick={() =>
                    void runAction(() => apiClient.nodes.purge(node.id))
                  }
                  disabled={actionLoading}>
                  Delete forever
                </Button>
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </>
    )
  }

  return (
    <Stack>
      <Title order={2}>Trash</Title>
      {error ? <Alert color="red">{error}</Alert> : null}
      <Paper withBorder p="md">
        <Title order={4} mb="sm">
          Folders
        </Title>
        <Table mb="lg">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Deleted at</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {renderRows(folders, 'No folders in trash.')}
          </Table.Tbody>
        </Table>

        <Title order={4} mb="sm">
          Files
        </Title>
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Deleted at</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{renderRows(files, 'No files in trash.')}</Table.Tbody>
        </Table>
      </Paper>
    </Stack>
  )
}
