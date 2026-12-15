import { t } from "../i18n/i18n";

// Every error code the backend can send, with the text the user sees.
// The codes come from Laravel (ApiFormRequest, DomainError, bootstrap/app.php).
const MESSAGES = {
  // Field errors (422)
  requiredField: "This field is required.",
  alreadyUsed: "This value is already used by another account.",
  weakPassword:
    "Password must be at least 8 characters, with letters and numbers.",
  wrongPassword: "The password is not correct.",
  passwordsDoNotMatch: "The two passwords are not the same.", // checked in the browser only
  notAnImage: "Please choose a JPG, PNG or WEBP picture.", // checked in the browser only
  imageTooBig: "The picture is bigger than 20 MB.", // checked in the browser only
  invalidField: "This value is not valid.",
  wrongPlatformUrl: "This address is not a link of this platform.",
  locationNotAvailable:
    "Your browser could not give your location. Type the numbers instead.", // browser only

  // Whole-request errors
  validationFailed: "Please check the highlighted fields.",
  invalidCredentials: "Wrong username / email or password.",
  accountBanned: "This account is banned.",
  invalidToken:
    "This reset link is invalid or expired. Please ask for a new one.",
  adminNotAllowed: "An admin account cannot do this.",
  notAdmin: "Only an admin can open this page.",
  unauthenticated: "Your session has ended. Please sign in again.",
  tooManyRequests: "Too many tries. Please wait a minute and try again.",
  notFound: "Not found.",
  profileLimitReached: "An account can have at most 5 profiles.",
  lastProfile: "You cannot delete your only profile.",
  galleryFull: "Your gallery is full (30 pictures). Delete one to add another.",
  cannotSaveOwnProfile:
    "This is one of your own profiles, so you cannot save it.",
  noActiveProfile: "Choose an active profile first (My profiles page).",
  // Phase 4: sections and invitations
  sectionLimitReached: "A profile can have at most 10 sections.",
  sectionFull: "A section can have at most 50 people (members and invited).",
  alreadyMember: "This person is already in the section.",
  alreadyInvited: "This person is already invited and has not answered yet.",
  // Used by sections AND endorsements: a profile cannot choose itself.
  selfSelection: "You cannot choose the same profile you are using.",
  profileNotFound: "This profile does not exist any more.",
  invitationAnswered: "This invitation was already answered.",
  // Phase 5: endorsements
  alreadyRequested:
    "You already asked this person, and they have not answered yet.",
  requestAnswered: "This request was already answered.",
  chooseEndorser: "Choose the person who should endorse you.", // browser only
  chooseImages: "Add at least one picture of your work.", // browser only
  writeMessage: "Write a few words to the person.", // browser only
  tooManyImages: "You can send at most 20 pictures.", // browser only
  // Phase 6: the Trust Mark
  alreadyVerified: "This profile is already verified.",
  verificationWaiting: "Your request is already waiting for an admin.",
  chooseIdPhoto: "Choose a photo of your ID card.", // browser only
  notAnIdPhoto: "Please choose a JPG or PNG photo.", // browser only
  idPhotoTooBig: "The photo is bigger than 20 MB.", // browser only
  // Phase 7: events
  notVerified:
    "Only a verified profile can make events. Get the Trust Mark first.",
  lastPost: "An event keeps at least one post.",
  endBeforeStart: "The last day cannot be before the first day.", // browser only
  choosePlace: "Click the map to choose the place.", // browser only
  chooseEventPhoto: "Choose a picture for the post.", // browser only
  tooManyPostImages: "At most 10 pictures in one post.", // browser only
  // Phase 27: pages
  pageLimitReached:
    "This profile has all the pages it can have (30 with the Trust Mark, 10 without).",
  pageFull: "A page can have at most 200 blocks.",
  blockFull: "This block is full (30 pictures).",
  fileBoxOff: "Turn on the file box of this page first.",
  fileBoxFull: "A file box can have at most 30 folders.",
  folderFull: "A folder can have at most 100 files.",
  notADocument: "Please choose a PDF, Word, Excel, PowerPoint, TXT or CSV file.", // browser only
  notAVideo: "Please choose an MP4, WEBM or MOV video.", // browser only
  notAVideoLink: "Please paste a YouTube or Vimeo link.", // browser only
  fileTooBig: "The file is bigger than 20 MB.", // browser only
  fileTooBig5: "The file is bigger than 5 MB.", // browser only
  notAPicture: "Please choose a JPG, PNG or WebP picture.", // browser only
  notABackground: "Please choose a JPG, PNG, WebP, GIF, MP4 or WebM file.", // browser only
  notASound: "Please choose an MP3, WAV, OGG or M4A sound file.", // browser only
  // Phase 8: the admin and the accounts
  alreadyBanned: "This account is already banned.",
  alreadyActive: "This account is not banned.",
  noTrustMark: "This profile has no Trust Mark.",
  // Phase 9: reports
  ownContent: "You cannot report your own content.",
  alreadyReported: "You already reported this. An admin will check it soon.",
  reasonTooShort: "Write at least 5 letters.", // browser only
  reportHandled: "This report was already handled.",
  // Phase 10: the lists of the admin
  inUse: "Profiles or events use it, so it cannot be deleted.",
  hasJobTitles: "Delete the job titles of this field first.",
  // Phase 11: the chat
  pinLimitReached:
    "You can pin up to 5 conversations. Unpin one first.",
  cannotMessageOwnProfile:
    "This is one of your own profiles, so you cannot message it.",
  messageEmpty: "Write a message or choose a file.", // browser only
  notAChatFile: "Please choose a picture, a PDF, an Office, text or zip file.", // browser only
  chatFileTooBig: "The file is bigger than 20 MB.", // browser only
  // Phase 12: the assistant
  assistantNoLocation:
    "Your location could not be read, so the results are not sorted by distance.", // browser only
  networkError: "Cannot reach the server. Check that Laravel is running.",
  unknownError: "Something went wrong. Please try again.",
};

// The text in the language of the site (i18n/ar.js has the Arabic of each one).
export function messageFor(code) {
  return t(MESSAGES[code] ?? MESSAGES.unknownError);
}
