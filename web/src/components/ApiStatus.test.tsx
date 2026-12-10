import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ApiStatus } from './ApiStatus'

afterEach(cleanup)

describe('ApiStatus', () => {
  it('renders the API message', () => {
    render(<ApiStatus data={{ message: 'Hello', postgres: 'PostgreSQL 18' }} />)
    expect(screen.getByText('Hello')).toBeTruthy()
    expect(screen.getByText('PostgreSQL 18')).toBeTruthy()
  })

  it('renders an error', () => {
    render(<ApiStatus data={{ error: 'Could not reach API' }} />)
    expect(screen.getByText('Could not reach API')).toBeTruthy()
  })
})
