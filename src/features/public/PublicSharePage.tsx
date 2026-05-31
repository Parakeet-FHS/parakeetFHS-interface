import { Paper, Stack, Text, Title } from '@mantine/core'

export function PublicSharePage() {
  return (
    <div className="auth-page">
      <Paper withBorder p="xl" w={520}>
        <Stack>
          <Title order={2}>Public Share</Title>
          <Text c="dimmed">Public sharing is not available yet.</Text>
        </Stack>
      </Paper>
    </div>
  )
}
