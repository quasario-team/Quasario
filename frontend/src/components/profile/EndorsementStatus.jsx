import { StarRating } from "../ui/StarRating";
import { t } from "../../i18n/i18n";

// The state of a request, as a small colored label.
// pending = waiting for the answer; accepted = with its stars; rejected = said no.
export function EndorsementStatus({ request }) {
  if (request.status === "accepted") {
    return (
      <span className="status-chip status-accepted">
        {t("Accepted")}
        {request.endorsement && (
          <StarRating value={request.endorsement.rating} />
        )}
      </span>
    );
  }
  if (request.status === "rejected") {
    return <span className="status-chip status-rejected">{t("Rejected")}</span>;
  }
  return <span className="status-chip status-pending">{t("Waiting")}</span>;
}
