import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { useUsers } from '../hooks/useTicketsApi'
import { clearSelectedUser, setSelectedUser } from '../store/userSlice'
import { toggleTheme } from '../store/uiSlice'
import type { RootState } from '../store'
import type { User } from '../types/api'

export function Navbar() {
  const dispatch = useDispatch()
  const selectedUser = useSelector((state: RootState) => state.user.selectedUser)
  const theme = useSelector((state: RootState) => state.ui.theme)
  const { data: users = [] } = useUsers()

  useEffect(() => {
    if (!selectedUser && users[0]) {
      dispatch(setSelectedUser(users[0]))
    }
  }, [dispatch, selectedUser, users])

  const handleUserChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const user = users.find((item) => item.id === event.target.value)
    if (user) {
      dispatch(setSelectedUser(user))
    } else {
      dispatch(clearSelectedUser())
    }
  }

  return (
    <nav className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
      <Link to="/" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        Ticket App
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <span>Usuario</span>
          <select
            value={selectedUser?.id ?? ''}
            onChange={handleUserChange}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {users.map((user: User) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => dispatch(toggleTheme())}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        </button>
      </div>
    </nav>
  )
}
