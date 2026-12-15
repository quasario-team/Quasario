import { t } from "../i18n/i18n";
// The sentence and the page of each kind of notification (the type comes from Laravel).
// data = what Laravel saved when it sent it, e.g. { actor_name, actor_profile_id, section_id, section_name }.
// link = the page that opens on click, or null (nothing to open).

// Puts a name (Arabic or English) in its own invisible "box" (Unicode isolate),
// so an Arabic name does not turn the English sentence around it right to left.
function isolate(value) {
  return `⁨${value ?? ""}⁩`; // ⁨ = start of the box, ⁩ = end
}

const TEXTS = {
  // Phase 11: the chat (one notification until I open the conversation).
  new_message: (data) => ({
    text: t("{0} sent you a message.", [isolate(data.actor_name)]),
    link: `/messages/${data.conversation_id}`,
  }),
  section_invitation: (data) => ({
    text: t('{0} invited you to the section "{1}".', [
      isolate(data.actor_name),
      isolate(data.section_name),
    ]),
    link: "/sections/requests",
  }),
  invitation_accepted: (data) => ({
    text: t('{0} joined your section "{1}".', [
      isolate(data.actor_name),
      isolate(data.section_name),
    ]),
    link: `/p/${data.actor_profile_id}`,
  }),
  invitation_rejected: (data) => ({
    text: t('{0} said no to your section "{1}".', [
      isolate(data.actor_name),
      isolate(data.section_name),
    ]),
    link: `/p/${data.actor_profile_id}`,
  }),
  member_left: (data) => ({
    text: t('{0} left your section "{1}".', [
      isolate(data.actor_name),
      isolate(data.section_name),
    ]),
    link: `/p/${data.actor_profile_id}`,
  }),
  removed_from_section: (data) => ({
    text: t('{0} removed you from the section "{1}".', [
      isolate(data.actor_name),
      isolate(data.section_name),
    ]),
    link: `/p/${data.actor_profile_id}`,
  }),
  section_deleted: (data) => ({
    text: t('{0} deleted the section "{1}".', [
      isolate(data.actor_name),
      isolate(data.section_name),
    ]),
    link: null,
  }),
  // Phase 5: endorsements
  endorsement_request: (data) => ({
    text: t("{0} asked you to endorse their work.", [isolate(data.actor_name)]),
    link: `/endorsements/requests/${data.request_id}`,
  }),
  endorsement_accepted: (data) => ({
    text: t("{0} endorsed your work with {1} star{2}.", [
      isolate(data.actor_name),
      data.rating,
      data.rating > 1 ? "s" : "",
    ]),
    link: `/endorsements/requests/${data.request_id}`,
  }),
  endorsement_rejected: (data) => ({
    text: t("{0} said no to your endorsement request.", [
      isolate(data.actor_name),
    ]),
    link: `/endorsements/requests/${data.request_id}`,
  }),
  endorsement_deleted: (data) => ({
    text: t("{0} removed your endorsement from their page.", [
      isolate(data.actor_name),
    ]),
    link: `/p/${data.actor_profile_id}`,
  }),
  // Phase 6: the Trust Mark
  verification_accepted: () => ({
    text: t(
      "Your profile is verified. People now see the Trust Mark next to your name.",
    ),
    link: "/verification",
  }),
  verification_rejected: () => ({
    text: t(
      "Your verification request was not accepted. You can send a new photo.",
    ),
    link: "/verification",
  }),
  // Phase 7: the events (the admin answered or deleted one of mine)
  event_accepted: (data) => ({
    text: t('Your event "{0}" was accepted. Everyone can see it now.', [
      isolate(data.event_name),
    ]),
    link: `/events/${data.event_id}`,
  }),
  event_rejected: (data) => ({
    text: t(
      'Your event "{0}" was not accepted. You can edit it and send it again.',
      [isolate(data.event_name)],
    ),
    link: "/my-events",
  }),
  event_deleted: (data) => ({
    text: t('An admin deleted your event "{0}".', [isolate(data.event_name)]),
    link: null,
  }),
  // Phase 8: the admin took the Trust Mark from my profile, or banned / unbanned my account.
  trust_mark_revoked: () => ({
    text: t(
      "An admin withdrew the Trust Mark of your profile. You can send a new ID photo.",
    ),
    link: "/verification",
  }),
  account_banned: () => ({ text: t("Your account was banned."), link: null }),
  account_unbanned: () => ({
    text: t("Your account is active again."),
    link: null,
  }),
  // Phase 9: reports. An admin deleted my content, or found nothing wrong in my report.
  content_deleted: (data) => ({
    text:
      data.target_type === "post"
        ? t(
            'An admin deleted a post of your event "{0}" because it broke the rules.',
            [isolate(data.target_name)],
          )
        : t('An admin deleted your {0} "{1}" because it broke the rules.', [
            t(data.target_type),
            isolate(data.target_name),
          ]),
    link: data.target_type === "post" ? "/my-events" : null,
  }),
  report_dismissed: (data) => ({
    text: t(
      'An admin checked your report about "{0}" and found nothing against the rules.',
      [isolate(data.target_name)],
    ),
    link: null,
  }),
};

// A kind this list does not know gets a simple sentence.
export function describeNotification(notification) {
  const describe = TEXTS[notification.type];
  if (describe) return describe(notification.data ?? {});
  return { text: t("You have a new notification."), link: null };
}
