import { Redirect, Stack } from 'expo-router'
import { useEffect, useState } from 'react'
import * as SecureStore from 'expo-secure-store'

export default function AppLayout() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null)

  useEffect(() => {
    checkAuthStatus()
  }, [])

  const checkAuthStatus = async () => {
    try {
      const token = await SecureStore.getItemAsync('auth_token')
      setIsAuthenticated(!!token)
    } catch (error) {
      console.error('Error checking auth status:', error)
      setIsAuthenticated(false)
    }
  }

  // Show loading while checking auth state
  if (isAuthenticated === null) {
    return null // or a loading component
  }

  // If user is not signed in, redirect to auth
  if (!isAuthenticated) {
    return <Redirect href={'/(auth)/login'} />
  }

  return <Stack screenOptions={{ headerShown: false }} />
}
