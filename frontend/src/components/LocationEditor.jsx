import "leaflet/dist/leaflet.css";
import { createElement, useEffect, useState } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { readApiError } from "../api/client";
import { deleteLocation, getLocation, saveLocation } from "../api/profiles";
import { messageFor } from "../messages";
import { ConfirmDialog } from "./ConfirmDialog";
import { ImagePickerButton } from "./ImagePickerButton";
import { pinIcon } from "./MapPin";
import { TextArea } from "./TextArea";
import { TextInput } from "./TextInput";

// The same rules as the backend (SaveLocationRequest).
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 2 * 1024 * 1024; // 2 MB
const LIMITS = { latitude: 90, longitude: 180 };
const EMPTY_FORM = { latitude: "", longitude: "", directions: "" };

// A photo tag (built with createElement, like the TextInput box).
function Photo({ url, alt }) {
  return createElement("img", { src: url, alt });
}

// Turn a saved location into the values of the form (all strings).
function formFromLocation(location) {
  if (!location) return EMPTY_FORM;
  return {
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    directions: location.directions ?? "",
  };
}

// Check one number box: empty -> requiredField, not a number or too big -> invalidField.
function checkNumber(text, limit) {
  if (text.trim() === "") return "requiredField";
  const number = Number(text);
  if (Number.isNaN(number) || Math.abs(number) > limit) return "invalidField";
  return undefined;
}

// Syria in the middle of the map when there is no place yet.
const SYRIA_CENTER = [34.8, 38.5];

// The point of the form as [latitude, longitude], or null if the boxes are empty or wrong.
function pointFromForm(form) {
  if (
    checkNumber(form.latitude, LIMITS.latitude) ||
    checkNumber(form.longitude, LIMITS.longitude)
  )
    return null;
  return [Number(form.latitude), Number(form.longitude)];
}

// Lives INSIDE the map: a click on the map gives the place of the click.
function ClickToPick({ onPick }) {
  useMapEvents({
    click: (event) => onPick(event.latlng.lat, event.latlng.lng),
  });
  return null;
}

// Lives INSIDE the map: moves the map to a point (when the page opens or after "Use my current location").
// It does NOT move after a click, so the map stays where the user is looking.
function MoveTo({ focus }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.setView([focus.latitude, focus.longitude], 16);
  }, [map, focus]);
  return null;
}

// "Location" box of the Edit profile page (phase 2, feature 8; the map was added in phase 3).
// The user clicks the map, drags the pin, takes the place from the browser, or types the numbers.
export function LocationEditor({ profileId }) {
  const [saved, setSaved] = useState(null); // the location in Laravel, or null
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [placeFile, setPlaceFile] = useState(null); // a new picture, not sent yet
  const [removeImage, setRemoveImage] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [focus, setFocus] = useState(null); // where the map should move to: { latitude, longitude }

  useEffect(() => {
    getLocation(profileId)
      .then((location) => {
        setSaved(location);
        setForm(formFromLocation(location));
        if (location)
          setFocus({
            latitude: location.latitude,
            longitude: location.longitude,
          });
        setLoaded(true);
      })
      .catch((error) => setFormError(messageFor(readApiError(error).code)));
  }, [profileId]);

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setNotice("");
  }

  // A click on the map (or the end of dragging the pin): put the place in the two boxes.
  function pickPoint(latitude, longitude) {
    setField("latitude", latitude.toFixed(7));
    setField("longitude", longitude.toFixed(7));
  }

  // Ask the browser where we are (it shows "Allow location?" to the user).
  function fillMyLocation() {
    setFormError("");
    if (!navigator.geolocation) {
      setFormError(messageFor("locationNotAvailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        pickPoint(position.coords.latitude, position.coords.longitude);
        // Move the map there too, so the user sees the pin.
        setFocus({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      () => setFormError(messageFor("locationNotAvailable")),
    );
  }

  function handlePick(file) {
    setFormError("");
    if (!ALLOWED_TYPES.includes(file.type)) {
      setFormError(messageFor("notAnImage"));
      return;
    }
    if (file.size > MAX_SIZE) {
      setFormError(messageFor("imageTooBig"));
      return;
    }
    setPlaceFile(file);
    setRemoveImage(false);
    setNotice("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    setNotice("");

    const errors = {};
    for (const name of Object.keys(LIMITS)) {
      const code = checkNumber(form[name], LIMITS[name]);
      if (code) errors[name] = code;
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSending(true);
    try {
      const location = await saveLocation(profileId, {
        latitude: form.latitude.trim(),
        longitude: form.longitude.trim(),
        directions: form.directions.trim(),
        placeImage: placeFile,
        removePlaceImage: removeImage,
      });
      setSaved(location);
      setForm(formFromLocation(location));
      setPlaceFile(null);
      setRemoveImage(false);
      setNotice("Your location was saved.");
    } catch (error) {
      const { code, fields } = readApiError(error);
      setFieldErrors(fields);
      setFormError(messageFor(code));
    }
    setSending(false);
  }

  async function handleDelete() {
    setFormError("");
    setDeleting(true);
    try {
      await deleteLocation(profileId);
      setSaved(null);
      setForm(EMPTY_FORM);
      setPlaceFile(null);
      setRemoveImage(false);
      setNotice("Your location was removed.");
    } catch (error) {
      setFormError(messageFor(readApiError(error).code));
    }
    setDeleting(false);
    setAskDelete(false);
  }

  const showSavedPhoto = saved?.place_image && !removeImage && !placeFile;
  const mapAddress = saved
    ? `https://www.google.com/maps?q=${saved.latitude},${saved.longitude}`
    : null;
  const point = pointFromForm(form); // where the pin stands now (null = no pin)

  return (
    <form className="form panel" onSubmit={handleSubmit} noValidate>
      <h2>Location</h2>
      <p className="field-hint">
        Where people can find you. Click the map to put your pin, or drag the
        pin to move it.
      </p>

      {formError && <p className="alert alert-error">{formError}</p>}
      {notice && <p className="alert alert-success">{notice}</p>}

      <button
        className="btn btn-outline"
        type="button"
        onClick={fillMyLocation}
        disabled={!loaded}
      >
        Use my current location
      </button>

      {/* The map: always shown (the box keeps its shape even before a place is chosen). */}
      <div className="map-box map-box-picker">
        <MapContainer
          center={SYRIA_CENTER}
          zoom={7}
          scrollWheelZoom={false}
          className="map-view"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPick onPick={pickPoint} />
          <MoveTo focus={focus} />
          {point && (
            <Marker
              position={point}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const place = event.target.getLatLng();
                  pickPoint(place.lat, place.lng);
                },
              }}
            />
          )}
        </MapContainer>
        {!point && (
          <div className="map-status">Click the map to choose your place</div>
        )}
      </div>

      <div className="field-row">
        <TextInput
          id="latitude"
          label="Latitude"
          inputMode="decimal"
          placeholder="33.5138"
          value={form.latitude}
          onChange={(value) => setField("latitude", value)}
          error={fieldErrors.latitude}
        />
        <TextInput
          id="longitude"
          label="Longitude"
          inputMode="decimal"
          placeholder="36.2765"
          value={form.longitude}
          onChange={(value) => setField("longitude", value)}
          error={fieldErrors.longitude}
        />
      </div>

      {mapAddress && (
        <a
          className="link-button"
          href={mapAddress}
          target="_blank"
          rel="noreferrer"
        >
          Open the saved place in Google Maps ↗
        </a>
      )}

      <TextArea
        id="directions"
        label="Directions (optional)"
        placeholder="Second floor, next to the bakery"
        maxLength={1000}
        value={form.directions}
        onChange={(value) => setField("directions", value)}
        error={fieldErrors.directions}
      />

      <div className="field">
        <span className="label">Photo of the place (optional)</span>
        {showSavedPhoto && (
          <div className="location-photo">
            <Photo url={saved.place_image} alt="The place" />
          </div>
        )}
        {placeFile && (
          <span className="field-hint">
            New photo: {placeFile.name} (saved when you press Save)
          </span>
        )}
        {removeImage && (
          <span className="field-hint">
            The photo will be removed when you press Save.
          </span>
        )}
        {fieldErrors.place_image && (
          <span className="field-error">
            {messageFor(fieldErrors.place_image)}
          </span>
        )}
        <div className="dialog-actions">
          <ImagePickerButton
            label={showSavedPhoto ? "Change photo" : "Choose photo"}
            onPick={handlePick}
            disabled={sending}
          />
          <button
            className="btn btn-danger-outline"
            type="button"
            onClick={() => {
              setPlaceFile(null);
              setRemoveImage(Boolean(saved?.place_image));
            }}
            disabled={sending || (!showSavedPhoto && !placeFile)}
          >
            Remove photo
          </button>
        </div>
      </div>

      <div className="dialog-actions">
        <button
          className="btn btn-danger-outline"
          type="button"
          onClick={() => setAskDelete(true)}
          disabled={sending || !saved}
        >
          Delete location
        </button>
        <button
          className="btn btn-primary"
          type="submit"
          disabled={sending || !loaded}
        >
          {sending ? "Saving..." : "Save location"}
        </button>
      </div>

      {askDelete && (
        <ConfirmDialog
          title="Delete your location?"
          text="People will not see where you work any more."
          confirmLabel="Delete"
          busyLabel="Deleting..."
          busy={deleting}
          onCancel={() => setAskDelete(false)}
          onConfirm={handleDelete}
        />
      )}
    </form>
  );
}
