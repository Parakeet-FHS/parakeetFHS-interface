import { Paper, Stack, Text, Title } from '@mantine/core'

export function SettingsPage() {
  return (
    <Stack>
      <Title order={2}>Settings</Title>
      <Paper withBorder p="md">
        <Stack>
          <Text c="dimmed">Usage reporting is not available yet.</Text>
        </Stack>
      </Paper>
    </Stack>
  )
}
