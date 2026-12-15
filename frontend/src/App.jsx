import { Route, Routes } from "react-router-dom";
import { GuestOnly, RequireAdmin, RequireAuth } from "./auth/guards";
import { AppSidebar } from "./components/layout/AppSidebar";
import { PlanetLayout } from "./components/layout/PlanetLayout";
import { PushPrompt } from "./components/layout/PushPrompt";
import { ScrollMemory } from "./components/layout/ScrollMemory";
import { AccountSettingsPage } from "./pages/account/AccountSettingsPage";
import { AdminAccountPage } from "./pages/admin/AdminAccountPage";
import { AdminAccountsPage } from "./pages/admin/AdminAccountsPage";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminEventPage } from "./pages/admin/AdminEventPage";
import { AdminEventsPage } from "./pages/admin/AdminEventsPage";
import { AdminLookupsPage } from "./pages/admin/AdminLookupsPage";
import { AdminReportPage } from "./pages/admin/AdminReportPage";
import { AdminReportsPage } from "./pages/admin/AdminReportsPage";
import { AdminVerificationRequestPage } from "./pages/admin/AdminVerificationRequestPage";
import { AdminVerificationsPage } from "./pages/admin/AdminVerificationsPage";
import { AssistantPage } from "./pages/chat/AssistantPage";
import { ChangePasswordPage } from "./pages/account/ChangePasswordPage";
import { ChatPage } from "./pages/chat/ChatPage";
import { ConversationsPage } from "./pages/chat/ConversationsPage";
import { EndorsementRequestPage } from "./pages/endorsements/EndorsementRequestPage";
import { EndorsementsPage } from "./pages/endorsements/EndorsementsPage";
import { NewEndorsementRequestPage } from "./pages/endorsements/NewEndorsementRequestPage";
import { EventPage } from "./pages/events/EventPage";
import { EventsPage } from "./pages/events/EventsPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { HomePage } from "./pages/home/HomePage";
import { MapPage } from "./pages/home/MapPage";
import { MyEventFormPage } from "./pages/events/MyEventFormPage";
import { MyEventsPage } from "./pages/events/MyEventsPage";
import { MyProfilesPage } from "./pages/profile/MyProfilesPage";
import { NotFoundPage } from "./pages/home/NotFoundPage";
import { NotificationsPage } from "./pages/account/NotificationsPage";
import { OnboardingPage } from "./pages/auth/OnboardingPage";
import { PageEditorPage } from "./pages/profile/PageEditorPage";
import { ProfileFormPage } from "./pages/profile/ProfileFormPage";
import { ProfilePageView } from "./pages/profile/ProfilePageView";
import { PublicProfilePage } from "./pages/profile/PublicProfilePage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
import { SavedPage } from "./pages/profile/SavedPage";
import { SectionRequestsPage } from "./pages/endorsements/SectionRequestsPage";
import { SettingsPage } from "./pages/account/SettingsPage";
import { SignInPage } from "./pages/auth/SignInPage";
import { SignUpPage } from "./pages/auth/SignUpPage";
import { VerificationPage } from "./pages/profile/VerificationPage";

// The map of the site: every address and the page it shows.
// Phase 2 adds the profile pages; phase 3 adds the pages a visitor can browse;
// phase 4 notifications and sections; phase 5 endorsements; phase 6 the Trust Mark;
// phase 7 the events; phase 8 the accounts for the admin; phase 9 the reports;
// phase 10 the lists (cities, job fields, job titles); phase 11 the chat;
// phase 12 the AI assistant.
export default function App() {
  return (
    <>
    <ScrollMemory />
    <AppSidebar />
    <PushPrompt />
    <Routes>
      {/* Everyone */}
      {/* Phase 26: Home and Events share one frame, so the planet is not loaded again between them. */}
      <Route element={<PlanetLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<EventsPage />} />
      </Route>
      {/* The email link opens this page, so it works signed in or not. */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      {/* The page of a service provider: a visitor can open it too. */}
      <Route path="/p/:id" element={<PublicProfilePage />} />
      {/* Phase 27: one page of a profile. */}
      <Route path="/pages/:pageId" element={<ProfilePageView />} />
      {/* The map of the service providers: a visitor can open it too. */}
      <Route path="/map" element={<MapPage />} />
      {/* Phase 7: the accepted events (list + one event): a visitor can open them too. */}
      <Route path="/events/:id" element={<EventPage />} />
      {/* Phase 12: the AI assistant: a visitor can use it too. */}
      <Route path="/assistant" element={<AssistantPage />} />

      {/* Guests only */}
      <Route element={<GuestOnly />}>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* Signed in */}
      <Route element={<RequireAuth />}>
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/account" element={<AccountSettingsPage />} />
        <Route path="/settings/password" element={<ChangePasswordPage />} />
        <Route path="/profiles" element={<MyProfilesPage />} />
        <Route path="/profiles/new" element={<ProfileFormPage />} />
        <Route path="/profiles/:id/edit" element={<ProfileFormPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        {/* Phase 3: the providers my active profile saved. */}
        <Route path="/saved" element={<SavedPage />} />
        {/* Phase 4: my notifications. */}
        <Route path="/notifications" element={<NotificationsPage />} />
        {/* Phase 4: the section invitations waiting for my answer. */}
        <Route path="/sections/requests" element={<SectionRequestsPage />} />
        {/* Phase 5: my endorsement requests (Incoming / Sent), a new one, and one request. */}
        <Route path="/endorsements" element={<EndorsementsPage />} />
        <Route
          path="/endorsements/new"
          element={<NewEndorsementRequestPage />}
        />
        <Route
          path="/endorsements/requests/:id"
          element={<EndorsementRequestPage />}
        />
        {/* Phase 6: the Trust Mark of my active profile. */}
        <Route path="/verification" element={<VerificationPage />} />
        {/* Phase 7: the events of my active profile (list, new, edit). */}
        <Route path="/my-events" element={<MyEventsPage />} />
        <Route path="/my-events/new" element={<MyEventFormPage />} />
        <Route path="/my-events/:id/edit" element={<MyEventFormPage />} />
        {/* Phase 27: edit one of my pages. */}
        <Route path="/my-pages/:pageId" element={<PageEditorPage />} />
        {/* Phase 11: the conversations of my active profile (list + one chat). */}
        <Route path="/messages" element={<ConversationsPage />} />
        <Route path="/messages/:id" element={<ChatPage />} />
      </Route>

      {/* Admin only */}
      <Route element={<RequireAdmin />}>
        <Route path="/admin" element={<AdminDashboardPage />} />
        {/* Phase 6: the Trust Mark requests (list + one request). */}
        <Route
          path="/admin/verifications"
          element={<AdminVerificationsPage />}
        />
        <Route
          path="/admin/verifications/:id"
          element={<AdminVerificationRequestPage />}
        />
        {/* Phase 7: the events to check (list + one event). */}
        <Route path="/admin/events" element={<AdminEventsPage />} />
        <Route path="/admin/events/:id" element={<AdminEventPage />} />
        {/* Phase 8: the accounts (list + one account: ban, unban, Trust Mark). */}
        <Route path="/admin/accounts" element={<AdminAccountsPage />} />
        <Route path="/admin/banned" element={<AdminAccountsPage key="banned" bannedOnly />} />
        <Route path="/admin/accounts/:id" element={<AdminAccountPage />} />
        {/* Phase 9: the reports (list + one report: delete the content or dismiss). */}
        <Route path="/admin/reports" element={<AdminReportsPage />} />
        <Route path="/admin/reports/:id" element={<AdminReportPage />} />
        {/* Phase 10: the lists people choose from (cities, job fields, job titles). */}
        <Route path="/admin/lookups" element={<AdminLookupsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </>
  );
}
