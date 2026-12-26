import axios from 'axios'
import { useEffect, useState } from 'react'
import { API_URL } from '../config'

// The number of unread conversations, shown next to "Messages" in the sidebar.
// It is checked again every 30 seconds.
export default function useMessageCount() {
  const [messageCount, setMessageCount] = useState(0)

  const loadMessageCount = async () => {
    const token = localStorage.getItem('token')
    if (!token) return
    try {
      const result = await axios.get(API_URL + '/messages/unread-count', { headers: { Authorization: `Bearer ${token}` } })
      setMessageCount(result.data.data.unread_count)
    } catch (err) {
      console.log(err)
    }
  }

  useEffect(() => {
    loadMessageCount()
    const timer = setInterval(loadMessageCount, 30000)
    return () => clearInterval(timer)
  }, [])

  return [messageCount, setMessageCount]
}
