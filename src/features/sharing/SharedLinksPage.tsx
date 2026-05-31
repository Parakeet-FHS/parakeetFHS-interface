import { Paper, Stack, Text, Title } from '@mantine/core'

export function SharedLinksPage() {
  return (
    <Stack>
      <Title order={2}>Shared Links</Title>
      <Paper withBorder p="md">
        <Text c="dimmed">File sharing is not available yet.</Text>
      </Paper>
    </Stack>
  )
}
