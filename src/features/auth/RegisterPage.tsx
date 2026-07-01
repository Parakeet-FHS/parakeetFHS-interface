import {
  Alert,
  Anchor,
  Button,
  Group,
  Paper,
  PasswordInput,
  Stack,
  TextInput,
  Title,
} from '@mantine/core'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { apiClient } from '../../services/client'

export function RegisterPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passConfirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    if (password !== passConfirm) {
      setError('Passwords do not match.')
      setSubmitting(false)
      return
    }

    try {
      const created = await apiClient.auth.register(
        email,
        password,
        passConfirm
      )
      if (!created.success) {
        throw new Error(created.error.message)
      }
      await login(email, password)
      const redirect =
        (location.state as { from?: string } | undefined)?.from ?? '/files'
      navigate(redirect, { replace: true })
    } catch {
      setError('Registration failed. Check your details and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <Paper radius="md" p="xl" withBorder w={420}>
        <form onSubmit={onSubmit}>
          <Stack>
            <Title order={2}>Create account</Title>
            {error ? <Alert color="red">{error}</Alert> : null}
            <TextInput
              label="Email"
              value={email}
              onChange={e => setEmail(e.currentTarget.value)}
              required
            />
            <PasswordInput
              label="Password"
              value={password}
              onChange={e => setPassword(e.currentTarget.value)}
              required
            />
            <PasswordInput
              label="Confirm password"
              value={passConfirm}
              onChange={e => setConfirm(e.currentTarget.value)}
              required
            />
            <Button type="submit" loading={submitting}>
              Create account
            </Button>
            <Group justify="center">
              <Anchor component={Link} to="/login" size="sm">
                Sign in instead
              </Anchor>
            </Group>
          </Stack>
        </form>
      </Paper>
    </div>
  )
}
