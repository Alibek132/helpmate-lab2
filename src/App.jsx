import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import HomePage from "./pages/HomePage.jsx";
import JobsPage from "./pages/JobsPage.jsx";
import JobDetailsPage from "./pages/JobDetailsPage.jsx";
import StudentsPage from "./pages/StudentsPage.jsx";
import StudentProfilePage from "./pages/StudentProfilePage.jsx";
import { LoginPage, RegisterPage } from "./pages/AuthPages.jsx";
import { PostJobPage, PostResumePage } from "./pages/FormPages.jsx";
import { ApplicationsPage, MessagesPage, ProfilePage } from "./pages/DashboardPages.jsx";
import AboutPage, { NotFoundPage } from "./pages/AboutPage.jsx";
import ReviewsPage from "./pages/ReviewsPage.jsx";

const oldRoutes = {
  "/index.html": "/",
  "/jobs.html": "/jobs",
  "/job-details.html": "/jobs/1",
  "/students.html": "/students",
  "/student-profile.html": "/students/1",
  "/post-job.html": "/post-job",
  "/post-resume.html": "/post-resume",
  "/login.html": "/login",
  "/register.html": "/register",
  "/profile.html": "/profile",
  "/applications.html": "/applications",
  "/messages.html": "/messages",
  "/about.html": "/about",
};

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="jobs" element={<JobsPage />} />
        <Route path="jobs/:id" element={<JobDetailsPage />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="students/:id" element={<StudentProfilePage />} />
        <Route path="post-job" element={<PostJobPage />} />
        <Route path="post-resume" element={<PostResumePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="reviews" element={<ReviewsPage />} />
        {Object.entries(oldRoutes).map(([from, to]) => <Route key={from} path={from} element={<Navigate replace to={to} />} />)}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
