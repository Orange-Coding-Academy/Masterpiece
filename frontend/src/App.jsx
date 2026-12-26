import { Navigate, Route, Routes } from 'react-router-dom'

// Website pages
import Landing from './pages/landing/Landing'
import Login from './pages/auth/Login'
import AdminLogin from './pages/auth/AdminLogin'
import Register from './pages/auth/Register'
import RegisterStudent from './pages/auth/RegisterStudent'
import RegisterCompany from './pages/auth/RegisterCompany'
import Account from './pages/auth/Account'

// Public pages (anyone can open them)
import PublicLayout from './layouts/PublicLayout'
import PublicTasks from './pages/public/Tasks'
import TaskDetails from './pages/public/TaskDetails'
import PublicPortfolio from './pages/public/PublicPortfolio'
import PublicTrainings from './pages/public/Trainings'
import TrainingDetails from './pages/public/TrainingDetails'

// Student pages
import MemberLayout from './layouts/MemberLayout'
import MemberDashboard from './pages/member/Dashboard'
import MyTasks from './pages/member/MyTasks'
import TaskDetail from './pages/member/TaskDetail'
import MyApplications from './pages/member/MyApplications'
import Apply from './pages/member/Apply'
import TrainingApply from './pages/member/TrainingApply'
import MyPortfolio from './pages/member/Portfolio'
import Profile from './pages/member/Profile'

// Admin pages
import AdminLayout from './layouts/AdminLayout'
import AdminDashboard from './pages/admin/Dashboard'
import Members from './pages/admin/Members'
import Companies from './pages/admin/Companies'
import Categories from './pages/admin/Categories'
import Skills from './pages/admin/Skills'
import Tasks from './pages/admin/Tasks'
import Applications from './pages/admin/Applications'
import AdminTrainings from './pages/admin/Trainings'
import Payments from './pages/admin/Payments'
import Settings from './pages/admin/Settings'

// Company pages
import CompanyLayout from './layouts/CompanyLayout'
import CompanyDashboard from './pages/company/Dashboard'
import CompanyTasks from './pages/company/Tasks'
import CompanyApplications from './pages/company/Applications'
import CompanyTrainings from './pages/company/Trainings'
import CompanyReviews from './pages/company/Reviews'
import ReviewDetail from './pages/company/ReviewDetail'
import CompanyPayments from './pages/company/Payments'
import PaymentResult from './pages/company/PaymentResult'
import Notifications from './pages/Notifications'
import Messages from './pages/Messages'
import CompanyAccount from './pages/company/Account'

function App() {
  return (
    <Routes>
      <Route path='/' element={<Landing />} />
      <Route path='/login' element={<Login />} />
      <Route path='/register' element={<Register />} />
      <Route path='/register/student' element={<RegisterStudent />} />
      <Route path='/register/company' element={<RegisterCompany />} />
      <Route path='/account' element={<Account />} />
      <Route path='/admin/login' element={<AdminLogin />} />

      {/* Public pages */}
      <Route element={<PublicLayout />}>
        <Route path='/tasks' element={<PublicTasks />} />
        <Route path='/tasks/:slug' element={<TaskDetails />} />
        <Route path='/trainings' element={<PublicTrainings />} />
        <Route path='/trainings/:slug' element={<TrainingDetails />} />
        <Route path='/portfolio/:slug' element={<PublicPortfolio />} />
      </Route>

      {/* The student pages are shown inside MemberLayout */}
      <Route path='/member' element={<MemberLayout />}>
        <Route index element={<MemberDashboard />} />
        <Route path='find' element={<PublicTasks />} />
        <Route path='find/:slug' element={<TaskDetails />} />
        <Route path='tasks' element={<MyTasks />} />
        <Route path='tasks/:id' element={<TaskDetail />} />
        <Route path='applications' element={<MyApplications />} />
        <Route path='apply/:taskId' element={<Apply />} />
        <Route path='trainings/apply/:id' element={<TrainingApply />} />
        <Route path='portfolio' element={<MyPortfolio />} />
        <Route path='notifications' element={<Notifications />} />
        <Route path='messages' element={<Messages area='member' />} />
        <Route path='profile' element={<Profile />} />
      </Route>

      {/* The admin pages are shown inside AdminLayout (sidebar + header) */}
      <Route path='/admin' element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path='members' element={<Members />} />
        <Route path='companies' element={<Companies />} />
        <Route path='categories' element={<Categories />} />
        <Route path='skills' element={<Skills />} />
        <Route path='tasks' element={<Tasks />} />
        <Route path='applications' element={<Applications />} />
        <Route path='trainings' element={<AdminTrainings />} />
        <Route path='payments' element={<Payments />} />
        <Route path='messages' element={<Messages area='admin' />} />
        <Route path='settings' element={<Settings />} />
      </Route>

      {/* The company pages are shown inside CompanyLayout */}
      <Route path='/company' element={<CompanyLayout />}>
        <Route index element={<CompanyDashboard />} />
        <Route path='tasks' element={<CompanyTasks />} />
        <Route path='applications' element={<CompanyApplications />} />
        <Route path='trainings' element={<CompanyTrainings />} />
        <Route path='reviews' element={<CompanyReviews />} />
        <Route path='reviews/:id' element={<ReviewDetail />} />
        <Route path='payments' element={<CompanyPayments />} />
        <Route path='payments/result' element={<PaymentResult />} />
        <Route path='notifications' element={<Notifications />} />
        <Route path='messages' element={<Messages area='company' />} />
        <Route path='account' element={<CompanyAccount />} />
      </Route>

      {/* Any other address goes to the home page */}
      <Route path='*' element={<Navigate to='/' />} />
    </Routes>
  )
}

export default App
