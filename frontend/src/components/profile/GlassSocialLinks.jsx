// From Uiverse.io by fuad_5270 - https://uiverse.io/fuad_5270/sharp-insect-63
// MIT License, Copyright (c) PriyanshuGupta28 (Priyanshu Gupta), fuad_5270 (Fuad Talukder)
import {
  FaFacebook,
  FaGithub,
  FaGlobe,
  FaInstagram,
  FaLinkedin,
  FaTelegram,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { t } from "../../i18n/i18n";

// The icon, the name and the glow colour of each platform (the same 9 as the backend).
const PLATFORMS = {
  whatsapp: { name: "WhatsApp", Icon: FaWhatsapp, color: "#25d366" },
  facebook: { name: "Facebook", Icon: FaFacebook, color: "#1877f2" },
  linkedin: { name: "LinkedIn", Icon: FaLinkedin, color: "#0a66c2" },
  youtube: { name: "YouTube", Icon: FaYoutube, color: "#e62117" },
  x: { name: "X", Icon: FaXTwitter, color: "#6b7280" },
  instagram: { name: "Instagram", Icon: FaInstagram, color: "#e1306c" },
  telegram: { name: "Telegram", Icon: FaTelegram, color: "#0088cc" },
  github: { name: "GitHub", Icon: FaGithub, color: "#6e5494" },
  website: { name: t("Website"), Icon: FaGlobe, color: "#7a4fe8" },
};

// The links of a profile: glass squares with a moving colour, and a name that floats up on hover.
export function GlassSocialLinks({ links }) {
  return (
    <ul className="sg-list">
      {links.map((link) => {
        const { name, Icon, color } = PLATFORMS[link.platform] ?? PLATFORMS.website;
        return (
          <li className="sg-item" key={link.platform} style={{ "--sg": color }}>
            <a
              className="sg-link"
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={name}
            >
              <span className="sg-filled" aria-hidden="true" />
              <Icon aria-hidden="true" />
            </a>
            <span className="sg-tooltip" aria-hidden="true">
              {name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
