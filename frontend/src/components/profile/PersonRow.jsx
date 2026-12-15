import { createElement } from "react";

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt, loading: "lazy", decoding: "async" });
}

// One person in a list: round photo, name, job title, and a place for buttons on the right.
// person = a small profile card from Laravel ({ id, display_name, profile_image, job_title }).
export function PersonRow({ person, children }) {
  return (
    <div className="person-row">
      <div className="result-avatar person-avatar">
        {person.profile_image ? (
          <Photo url={person.profile_image} alt="" />
        ) : (
          person.display_name.charAt(0).toUpperCase()
        )}
      </div>
      <div className="result-text">
        <p className="result-name" dir="auto">
          {person.display_name}
        </p>
        <p className="result-job">{person.job_title.name}</p>
      </div>
      {children && <div className="person-actions">{children}</div>}
    </div>
  );
}
