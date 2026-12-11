// =====================================
// LIFEDROP - UPDATED MAIN JAVASCRIPT
// =====================================

const API = "";

// =====================================
// COMMON HELPERS
// =====================================

function showMessage(id, message, success = false) {
    const element = document.getElementById(id);
    if (!element) return;

    element.textContent = message;
    element.style.color = success ? "green" : "#c62828";
}

async function apiRequest(url, options = {}) {
    const response = await fetch(API + url, {
        ...options,
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || data.error || "Something went wrong.");
    }

    return data;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[character];
    });
}


// =====================================
// REGISTRATION
// =====================================

const donorForm = document.getElementById("donorForm");

if (donorForm) {
    donorForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const donor = {
            name: document.getElementById("name").value.trim(),
            age: Number(document.getElementById("age").value),
            aadhaar: document.getElementById("aadhaar").value.trim(),
            phone: document.getElementById("phone").value.trim(),
            password: document.getElementById("password").value,
            blood_group: document.getElementById("blood_group").value,
            location: document.getElementById("location").value.trim(),
            last_donation: document.getElementById("lastDonation").value
        };

        if (!/^[0-9]{12}$/.test(donor.aadhaar)) {
            showMessage("donorMessage", "Enter a valid 12-digit test number.");
            return;
        }

        if (!/^[0-9]{10}$/.test(donor.phone)) {
            showMessage("donorMessage", "Enter a valid 10-digit phone number.");
            return;
        }

        if (donor.age < 18 || donor.age > 65) {
            showMessage("donorMessage", "Age must be between 18 and 65 for this project.");
            return;
        }

        if (donor.password.length < 8) {
            showMessage("donorMessage", "Password must contain at least 8 characters.");
            return;
        }

        try {
            const result = await apiRequest("/register", {
                method: "POST",
                body: JSON.stringify(donor)
            });

            showMessage("donorMessage", result.message, true);
            donorForm.reset();

        } catch (error) {
            showMessage("donorMessage", error.message);
        }
    });
}


// =====================================
// LOGIN
// =====================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const loginData = {
            phone: document.getElementById("loginPhone").value.trim(),
            password: document.getElementById("loginPassword").value
        };

        try {
            const result = await apiRequest("/login", {
                method: "POST",
                body: JSON.stringify(loginData)
            });

            showMessage("loginMessage", result.message, true);
            loginForm.reset();

            await loadProfile();

            document.getElementById("account")?.scrollIntoView({
                behavior: "smooth"
            });

        } catch (error) {
            showMessage("loginMessage", error.message);
        }
    });
}


// =====================================
// LOAD DONOR PROFILE
// =====================================

async function loadProfile() {
    try {
        const data = await apiRequest("/profile");

        document.getElementById("account").hidden = false;
        document.getElementById("donorSearchArea").hidden = false;
        document.getElementById("loginRequired").hidden = true;

        document.getElementById("accountName").textContent = data.name || "-";
        document.getElementById("accountBlood").textContent = data.blood_group || "-";
        document.getElementById("accountAge").textContent = data.age || "-";
        document.getElementById("accountLocation").textContent = data.location || "-";

        document.getElementById("accountLastDonation").textContent =
            data.last_donation || "Not recorded";

        document.getElementById("nextEligibleDate").textContent =
            data.next_eligible_date || "Not available";

        document.getElementById("eligibilityStatus").textContent =
            data.eligibility_status || "";

        const donationInput = document.getElementById("updateDonationDate");

        if (donationInput) {
            donationInput.value = data.last_donation || "";
            donationInput.max = new Date().toISOString().split("T")[0];
        }

        return true;

    } catch (error) {
        document.getElementById("account").hidden = true;
        document.getElementById("donorSearchArea").hidden = true;
        document.getElementById("loginRequired").hidden = false;

        return false;
    }
}


// =====================================
// LOGOUT
// =====================================

const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {
    logoutButton.addEventListener("click", async function () {
        try {
            const result = await apiRequest("/logout", {
                method: "POST",
                body: JSON.stringify({})
            });

            document.getElementById("account").hidden = true;
            document.getElementById("donorSearchArea").hidden = true;
            document.getElementById("loginRequired").hidden = false;

            showMessage("loginMessage", result.message, true);

        } catch (error) {
            showMessage("loginMessage", error.message);
        }
    });
}


// =====================================
// UPDATE DONATION DATE
// =====================================

const donationDateForm = document.getElementById("donationDateForm");

if (donationDateForm) {
    donationDateForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const lastDonation =
            document.getElementById("updateDonationDate").value;

        try {
            const result = await apiRequest("/update-donation-date", {
                method: "POST",
                body: JSON.stringify({
                    last_donation: lastDonation
                })
            });

            showMessage("donationMessage", result.message, true);
            await loadProfile();

        } catch (error) {
            showMessage("donationMessage", error.message);
        }
    });
}

// =====================================
// FIND BLOOD DONORS
// =====================================

const searchButton = document.getElementById("searchButton");

if (searchButton) {

    searchButton.addEventListener("click", async function () {

        const blood = document.getElementById("searchBlood").value.trim();
        const location = document.getElementById("searchLocation").value.trim();

        const results = document.getElementById("donorResults");

        results.textContent = "Searching donors...";

        const query = new URLSearchParams({
            blood_group: blood,
            location: location
        });

        try {

            const data = await apiRequest(
                "/search-donors?" + query.toString(),
                { method: "GET" }
            );

            results.innerHTML = "";

            if (!data.donors || data.donors.length === 0) {
                results.textContent = "No matching donors found.";
                return;
            }

            data.donors.forEach(function (donor) {

                const card = document.createElement("div");
                card.className = "donor-card";

                const heading = document.createElement("h3");
                heading.textContent = donor.name || "Donor";

                const bloodText = document.createElement("p");
                bloodText.textContent =
                    "Blood Group: " + (donor.blood_group || "-");

                const locationText = document.createElement("p");
                locationText.textContent =
                    "Location: " + (donor.location || "-");

                const age = document.createElement("p");
                age.textContent = "Age: " + (donor.age || "-");

                // MASKED PHONE NUMBER
                const phoneText = document.createElement("p");

                const phone = String(donor.phone || "");
                const validPhone = /^\d{10}$/.test(phone);

                const maskedPhone = validPhone
                    ? phone.substring(0, 5) + "*****"
                    : "Not provided";

                phoneText.textContent = "Contact: " + maskedPhone;

                // CONTACT DONOR BUTTON
                const contactButton = document.createElement("button");

                contactButton.textContent = "📞 Contact Donor";
                contactButton.className = "contact-donor-button";
                contactButton.disabled = !validPhone;

                contactButton.addEventListener("click", function () {

                    if (!validPhone) {
                        alert("Phone number is not available.");
                        return;
                    }

                    const confirmed = confirm(
                        "Show this donor's full phone number?"
                    );

                    if (confirmed) {

                        phoneText.textContent = "Contact: " + phone;

                        contactButton.textContent = "📞 Call Donor";

                        contactButton.onclick = function () {
                            window.location.href = "tel:" + phone;
                        };

                    }

                });

                card.append(
                    heading,
                    bloodText,
                    locationText,
                    age,
                    phoneText,
                    contactButton
                );

                results.appendChild(card);

            });

        } catch (error) {

            results.textContent = error.message;

        }

    });

}

        
// =====================================
// SUBMIT EMERGENCY REQUEST
// =====================================

const requestForm = document.getElementById("requestForm");

if (requestForm) {
    requestForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const requestData = {
            patient: document.getElementById("patient").value.trim(),
            blood_group: document.getElementById("requestBlood").value,
            hospital: document.getElementById("hospital").value.trim(),
            location: document.getElementById("requestLocation").value.trim(),
            contact: document.getElementById("contact").value.trim(),
            units: Number(document.getElementById("units").value)
        };

        if (!/^[0-9]{10}$/.test(requestData.contact)) {
            showMessage("requestMessage", "Enter a valid 10-digit contact number.");
            return;
        }

        try {
            const result = await apiRequest("/emergency-request", {
                method: "POST",
                body: JSON.stringify(requestData)
            });

            showMessage("requestMessage", result.message, true);
            requestForm.reset();

        } catch (error) {
            showMessage("requestMessage", error.message);
        }
    });
}


// =====================================
// SOS BUTTON
// =====================================


       const sosButton = document.getElementById("sosButton");

if (sosButton) {
    sosButton.addEventListener("click", async function (event) {

        event.preventDefault();

        const patient = document.getElementById("patient")?.value.trim();
        const bloodGroup = document.getElementById("requestBlood")?.value;
        const hospital = document.getElementById("hospital")?.value.trim();
        const location = document.getElementById("requestLocation")?.value.trim();
        const contact = document.getElementById("contact")?.value.trim();
        const units = Number(document.getElementById("units")?.value);

        if (!patient || !bloodGroup || !hospital ||
            !location || !contact || !units) {
            showMessage("requestMessage",
                "Please complete all emergency details before sending SOS.");
            return;
        }

        if (!/^[0-9]{10}$/.test(contact)) {
            showMessage("requestMessage",
                "Please enter a valid 10-digit contact number.");
            return;
        }

        const requestData = {
            patient: patient,
            blood_group: bloodGroup,
            hospital: hospital,
            location: location,
            contact: contact,
            units: units,
            is_sos: true
        };

        sosButton.disabled = true;

        try {
            const result = await apiRequest("/emergency-request", {
                method: "POST",
                body: JSON.stringify(requestData)
            });

            showMessage("requestMessage", result.message, true);

            const message =
                "SOS EMERGENCY ALERT!\n" +
                "Patient: " + patient + "\n" +
                "Blood Group: " + bloodGroup + "\n" +
                "Hospital: " + hospital + "\n" +
                "Location: " + location + "\n" +
                "Contact: " + contact + "\n" +
                "Units Required: " + units;

            window.location.href = "sms:?body=" + encodeURIComponent(message);

        } catch (error) {
            showMessage("requestMessage", error.message);
            sosButton.disabled = false;
        }
    });
}

// =====================================
// VIEW EMERGENCY REQUESTS
// =====================================

document.getElementById("loadRequestsButton").addEventListener("click", async function () {

    const results = document.getElementById("requestResults");

    results.textContent = "Loading emergency requests...";

    try {

        const data = await apiRequest("/emergency-requests");

        results.innerHTML = "";

        if (!data.requests || data.requests.length === 0) {
            results.textContent = "No emergency requests available.";
            return;
        }

        data.requests.forEach(function (request) {

            const card = document.createElement("div");
            card.className = "request-card";

            const heading = document.createElement("h3");
            heading.textContent = "Patient: " + (request.patient || "Not provided");

            const blood = document.createElement("p");
            blood.textContent = "Blood Group: " + (request.blood_group || "Not provided");

            const hospital = document.createElement("p");
            hospital.textContent = "Hospital: " + (request.hospital || "Not provided");

            const location = document.createElement("p");
            location.textContent = "Location: " + (request.location || "Not provided");

            const units = document.createElement("p");
            units.textContent = "Units Required: " + (request.units || "Not provided");

            const contactLabel = document.createElement("p");
            const phone = String(request.contact || "");

            if (/^\d{10}$/.test(phone)) {
                contactLabel.innerHTML =
                    'Contact: <a href="tel:' + phone + '">' + phone + '</a>';
            } else {
                contactLabel.textContent = "Contact: Not provided";
            }

            // DELETE BUTTON
            const deleteButton = document.createElement("button");

            deleteButton.textContent = "Delete Completed Request";
            deleteButton.className = "delete-request-button";

            deleteButton.addEventListener("click", async function () {

                const confirmed = confirm(
                    "Has this emergency request been completed? Delete it?"
                );

                if (!confirmed) return;

                try {

                    await apiRequest("/emergency-request/" + request.id, {
                        method: "DELETE"
                    });

                    card.remove();

                    if (results.children.length === 0) {
                        results.textContent = "No emergency requests available.";
                    }

                } catch (error) {
                    alert(error.message);
                }

            });

            // SHOW RED SOS LABEL FOR URGENT REQUESTS
if (request.is_sos) {
    card.classList.add("sos-request-card");

    const sosLabel = document.createElement("span");
    sosLabel.className = "sos-alert-label";
    sosLabel.textContent = "🚨 SOS ALERT";

    card.append(sosLabel);
}

card.append(
    heading,
    blood,
    hospital,
    location,
    units,
    contactLabel,
    deleteButton
);

            results.appendChild(card);

        });

    } catch (error) {

        results.textContent = error.message;

    }

});


// =====================================
// LIFEDROP - IMPROVED NEARBY MAP
// =====================================

let map = null;
let mapMarkers = [];
let mapSearchCenter = null;

const MAP_SEARCH_RADIUS = 30000; // 30 KM

const overpassServers = [
    "https://ovp.dresel.systems/api-as/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass-api.de/api/interpreter"
];
// =====================================
// INITIALIZE MAP
// =====================================

function initializeMap() {
    const mapElement = document.getElementById("map");

    if (!mapElement || typeof L === "undefined" || map) return;

    map = L.map("map").setView([20.5937, 78.9629], 5);

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }
    ).addTo(map);

    setTimeout(() => map.invalidateSize(), 300);
}


// =====================================
// CLEAR MARKERS
// =====================================

function clearMapMarkers() {
    if (!map) return;

    mapMarkers.forEach(marker => {
        map.removeLayer(marker);
    });

    mapMarkers = [];
}


// =====================================
// CUSTOM MAP MARKERS
// =====================================

function addMapMarker(place, type) {

    const color = type === "Blood Bank" ? "#e63946" : "#2878df";

    const symbol = type === "Blood Bank" ? "✚" : "H";

    const customIcon = L.divIcon({
        className: "lifedrop-map-marker",
        html: `
            <div style="
                background:${color};
                color:white;
                width:34px;
                height:34px;
                border-radius:50%;
                border:3px solid white;
                display:flex;
                align-items:center;
                justify-content:center;
                font-size:17px;
                font-weight:bold;
                box-shadow:0 2px 7px rgba(0,0,0,0.4);
            ">${symbol}</div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17]
    });

    const marker = L.marker(
        [place.lat, place.lon],
        { icon: customIcon }
    ).addTo(map);

    const popup = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = place.name;

    const category = document.createElement("p");
    category.textContent = type;

    const distance = document.createElement("p");
    distance.textContent = "Distance: " +
        place.distance.toFixed(2) + " km";

    popup.append(name, category, distance);

    marker.bindPopup(popup);

    mapMarkers.push(marker);

    return marker;
}


// =====================================
// GET CURRENT LOCATION
// =====================================

function getCurrentLocation() {

    return new Promise((resolve, reject) => {

        if (!navigator.geolocation) {
            reject(new Error(
                "Your browser does not support location services."
            ));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            position => {
                resolve({
                    lat: position.coords.latitude,
                    lon: position.coords.longitude
                });
            },
            error => {
                if (error.code === 1) {
                    reject(new Error(
                        "Location permission denied. Please allow location access or search for a location manually."
                    ));
                } else {
                    reject(new Error(
                        "Unable to get your location. Please try again."
                    ));
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 60000
            }
        );

    });
}


// =====================================
// SHOW SELECTED LOCATION
// =====================================

function showSelectedLocation(lat, lon, label) {

    initializeMap();

    if (!map) return;

    mapSearchCenter = L.latLng(lat, lon);

    clearMapMarkers();

    map.setView(mapSearchCenter, 13);

    const marker = L.marker([lat, lon]).addTo(map);

    marker.bindPopup(label).openPopup();

    mapMarkers.push(marker);

    setTimeout(() => map.invalidateSize(), 300);
}


// =====================================
// SEARCH LOCATION BY NAME
// =====================================


  async function searchMapLocation() {

    const input = document.getElementById("mapLocation");
    const results = document.getElementById("mapResults");

    let location = input.value.trim();

    if (!location) {
        results.textContent = "Please enter a location.";
        return;
    }

    initializeMap();

    results.textContent = "Searching location in India...";

    // Add India to searches that do not already specify a country.
    if (!/india/i.test(location)) {
        location += ", Karnataka, India";
    }

    try {

        const url =
            "https://nominatim.openstreetmap.org/search?" +
            "format=json&limit=5&countrycodes=in&addressdetails=1&q=" +
            encodeURIComponent(location);

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Location search service is unavailable.");
        }

        const places = await response.json();

        if (!places.length) {
            results.textContent =
                "Location not found in India. Try Bengaluru, Karnataka.";
            return;
        }

        // Prefer a result located in Karnataka, India.
        const place = places.find(p =>
            p.address?.country_code === "in" &&
            p.address?.state?.toLowerCase().includes("karnataka")
        ) || places.find(p =>
            p.address?.country_code === "in"
        );

        if (!place) {
            results.textContent =
                "No matching location found in India.";
            return;
        }

        const lat = Number(place.lat);
        const lon = Number(place.lon);

        showSelectedLocation(
            lat,
            lon,
            "Selected location: " + place.display_name
        );

        results.textContent =
            "Location selected: " + place.display_name +
            ". Now click Blood Banks or Hospitals.";

    } catch (error) {

        console.error("Location search error:", error);

        results.textContent =
            "Unable to search this location. Please try again.";

    }
}      


// =====================================
// LOCATION SEARCH BUTTON
// =====================================

const mapSearchButton =
    document.getElementById("mapSearchButton");

if (mapSearchButton) {
    mapSearchButton.addEventListener(
        "click",
        searchMapLocation
    );
}


// =====================================
// ENTER KEY LOCATION SEARCH
// =====================================

const mapLocationInput =
    document.getElementById("mapLocation");

if (mapLocationInput) {

    mapLocationInput.addEventListener("keydown", event => {

        if (event.key === "Enter") {
            event.preventDefault();
            searchMapLocation();
        }

    });

}


// =====================================
// MY CURRENT LOCATION BUTTON
// =====================================

const myLocationButton =
    document.getElementById("myLocationButton");

if (myLocationButton) {

    myLocationButton.addEventListener("click", async function () {

        const results = document.getElementById("mapResults");

        initializeMap();

        results.textContent = "Getting your current location...";

        try {

            const position = await getCurrentLocation();

            showSelectedLocation(
                position.lat,
                position.lon,
                "Your current location"
            );

            results.textContent =
                "Your current location is displayed. Choose Blood Banks or Hospitals.";

        } catch (error) {

            results.textContent = error.message;

        }

    });

}

// =====================================
// NEARBY BLOOD BANKS AND HOSPITALS
// =====================================

async function findNearbyPlaces(type) {

    initializeMap();

    const results = document.getElementById("mapResults");

    if (!map) {
        results.textContent = "Map could not be initialized.";
        return;
    }

    let center = mapSearchCenter;

    if (!center) {

        results.textContent = "Getting your current location...";

        try {

            const position = await getCurrentLocation();

            center = L.latLng(position.lat, position.lon);

            mapSearchCenter = center;

            map.setView(center, 12);

        } catch (error) {

            results.textContent = error.message;
            return;

        }
    }

    results.textContent =
        "Searching nearby " + type.toLowerCase() + "...";

    const radius =
        typeof MAP_SEARCH_RADIUS !== "undefined"
            ? MAP_SEARCH_RADIUS
            : 30000;

    let query;
    
           if (type === "Blood Bank") {

    const bloodRadius = MAP_SEARCH_RADIUS;

    query = `
        [out:json][timeout:60];
        (
            nwr["amenity"~"^(blood_bank|blood_donation)$"]
            (around:${bloodRadius},${center.lat},${center.lng});

            nwr["healthcare"~"^(blood_bank|blood_donation|blood_centre|blood_center)$",i]
            (around:${bloodRadius},${center.lat},${center.lng});

            nwr["name"~"(blood|transfusion)",i]
            (around:${bloodRadius},${center.lat},${center.lng});

            nwr["name:en"~"(blood|transfusion)",i]
            (around:${bloodRadius},${center.lat},${center.lng});

            nwr["operator"~"(blood bank|blood centre|blood center)",i]
            (around:${bloodRadius},${center.lat},${center.lng});
        );
        out center tags;
    `;


}else{

    // Keep the existing Hospital query unchanged.

    query = `
        [out:json][timeout:45];
        (
            nwr["amenity"="hospital"]
            (around:${radius},${center.lat},${center.lng});

            nwr["healthcare"="hospital"]
            (around:${radius},${center.lat},${center.lng});
        );
        out center tags;
    `;

}

    
            
    let data = null;

    // Try all available Overpass servers.

    for (const server of overpassServers) {

        let controller;
        let timeout;

        try {

            controller = new AbortController();

            timeout = setTimeout(() => {
                controller.abort();
            }, 60000);

            const response = await fetch(server, {

                method: "POST",

                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Accept": "application/json"
                },

                body: new URLSearchParams({
                    data: query
                }),

                signal: controller.signal

            });

            if (!response.ok) {
                throw new Error(
                    "Server returned HTTP " + response.status
                );
            }

            const responseText = await response.text();

            let parsedData;

            try {
                parsedData = JSON.parse(responseText);
            } catch {
                throw new Error("Server returned invalid JSON.");
            }

            if (!Array.isArray(parsedData.elements)) {
                throw new Error("Invalid map response.");
            }

            data = parsedData;

            console.log("Overpass server connected:", server);

            break;

        } catch (error) {

            console.error(
                "Overpass server failed:",
                server,
                error.message
            );

        } finally {

            if (timeout) {
                clearTimeout(timeout);
            }

        }
    }

            
      
    // All servers failed.

   // =====================================
    // FREE NOMINATIM FALLBACK FOR BLOOD BANKS
    // =====================================

    if (!data && type === "Blood Bank") {

        try {

            results.textContent =
                "Trying alternative free blood bank search...";

            const radius =
                typeof MAP_SEARCH_RADIUS !== "undefined"
                    ? MAP_SEARCH_RADIUS
                    : 30000;

            const latOffset = radius / 111000;

            const lonOffset =
                radius / (111000 * Math.cos(
                    center.lat * Math.PI / 180
                ));

            const viewbox = [
                center.lng - lonOffset,
                center.lat + latOffset,
                center.lng + lonOffset,
                center.lat - latOffset
            ].join(",");

            const url =
                "https://nominatim.openstreetmap.org/search?" +
                "format=jsonv2" +
                "&q=" + encodeURIComponent("blood bank") +
                "&countrycodes=in" +
                "&viewbox=" + encodeURIComponent(viewbox) +
                "&bounded=1" +
                "&limit=20" +
                "&addressdetails=1";

            const response = await fetch(url, {
                headers: {
                    "Accept": "application/json"
                }
            });

            if (!response.ok) {
                throw new Error(
                    "Alternative search failed: " + response.status
                );
            }

            const places = await response.json();

            data = {
                elements: places.map((place, index) => ({
                    type: "node",
                    id: place.place_id || index + 1,
                    lat: Number(place.lat),
                    lon: Number(place.lon),
                    tags: {
                        name: place.name || place.display_name
                    }
                }))
            };

            console.log(
                "Alternative blood bank search completed:",
                data.elements.length
            );

        } catch (error) {

            console.error(
                "Alternative blood bank search failed:",
                error
            );

        }
    }

    

    // =====================================
    // FREE NOMINATIM FALLBACK FOR BLOOD BANKS
    // =====================================

    if (!data && type === "Blood Bank") {

        try {

            results.textContent =
                "Trying alternative free blood bank search...";

            const radius =
                typeof MAP_SEARCH_RADIUS !== "undefined"
                    ? MAP_SEARCH_RADIUS
                    : 30000;

            const latOffset = radius / 111000;

            const lonOffset =
                radius / (111000 * Math.cos(
                    center.lat * Math.PI / 180
                ));

            const viewbox = [
                center.lng - lonOffset,
                center.lat + latOffset,
                center.lng + lonOffset,
                center.lat - latOffset
            ].join(",");

            const url =
                "https://nominatim.openstreetmap.org/search?" +
                "format=jsonv2" +
                "&q=" + encodeURIComponent("blood bank") +
                "&countrycodes=in" +
                "&viewbox=" + encodeURIComponent(viewbox) +
                "&bounded=1" +
                "&limit=20" +
                "&addressdetails=1";

            const response = await fetch(url, {
                headers: {
                    "Accept": "application/json"
                }
            });

            if (!response.ok) {
                throw new Error(
                    "Alternative search failed: " + response.status
                );
            }

            const places = await response.json();

            data = {
                elements: places.map((place, index) => ({
                    type: "node",
                    id: place.place_id || index + 1,
                    lat: Number(place.lat),
                    lon: Number(place.lon),
                    tags: {
                        name: place.name || place.display_name
                    }
                }))
            };

            console.log(
                "Alternative blood bank search completed:",
                data.elements.length
            );

        } catch (error) {

            console.error(
                "Alternative blood bank search failed:",
                error
            );

        }
    }

    // All search methods failed.

    if (!data) {

        results.textContent =
            "Blood bank search is temporarily unavailable. Please try again.";

        return;
    }

    // Clear previous markers.

    clearMapMarkers();

    const uniquePlaces = new Map();

    (data.elements || []).forEach(place => {

        const lat = Number(
            place.lat ?? place.center?.lat
        );

        const lon = Number(
            place.lon ?? place.center?.lon
        );

        if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
            return;
        }

        const distance =
            center.distanceTo(
                L.latLng(lat, lon)
            ) / 1000;

        const name =
            place.tags?.name ||
            (type === "Blood Bank"
                ? "Blood Bank"
                : "Hospital");

        const uniqueId = place.type + "-" + place.id;

        uniquePlaces.set(uniqueId, {
            lat,
            lon,
            name,
            distance
        });

    });

    const places = Array.from(uniquePlaces.values());

    // Sort by nearest distance.

    places.sort((a, b) => a.distance - b.distance);

    if (places.length === 0) {

        results.textContent =
            "No mapped " + type.toLowerCase() +
            " locations found within " +
            (radius / 1000) +
            " km. Try another location.";

        return;
    }

    // Display results.
    // =====================================
// DISPLAY NEARBY PLACES WITH DIRECTIONS
// =====================================

results.innerHTML = "";

const heading = document.createElement("h3");

heading.textContent =
    places.length + " nearby " +
    type.toLowerCase() + " locations found";

results.appendChild(heading);

places.forEach((place, index) => {

    const marker = addMapMarker(place, type);

    const item = document.createElement("div");

    item.className = "request-card";
    item.style.cursor = "pointer";

    const title = document.createElement("h3");
    title.textContent =
        (index + 1) + ". " + place.name;

    const category = document.createElement("p");
    category.textContent = type;

    const distance = document.createElement("p");
    distance.textContent =
        "Distance: " + place.distance.toFixed(2) + " km";

    // Google Maps directions link
    const directions = document.createElement("a");

    directions.textContent = "📍 Get Directions";

    directions.href =
        "https://www.google.com/maps/dir/?api=1&destination=" +
        place.lat + "," + place.lon;

    directions.target = "_blank";
    directions.rel = "noopener noreferrer";

    directions.className = "btn";

    directions.style.display = "inline-block";
    directions.style.margin = "8px 5px";
    directions.style.padding = "8px 12px";
    directions.style.textDecoration = "none";

    // Open location in Google Maps
    const googleMaps = document.createElement("a");

    googleMaps.textContent = "🗺️ Open in Google Maps";

    googleMaps.href =
        "https://www.google.com/maps/search/?api=1&query=" +
        place.lat + "," + place.lon;

    googleMaps.target = "_blank";
    googleMaps.rel = "noopener noreferrer";

    googleMaps.className = "btn";

    googleMaps.style.display = "inline-block";
    googleMaps.style.margin = "8px 5px";
    googleMaps.style.padding = "8px 12px";
    googleMaps.style.textDecoration = "none";

    // Prevent map card click when opening links
    directions.addEventListener("click", function(event) {
        event.stopPropagation();
    });

    googleMaps.addEventListener("click", function(event) {
        event.stopPropagation();
    });

    item.append(
        title,
        category,
        distance,
        directions,
        googleMaps
    );

    item.addEventListener("click", function() {

        map.setView(
            [place.lat, place.lon],
            16
        );

        marker.openPopup();

    });

    results.appendChild(item);

});

    // Zoom map to show all nearby places.

    if (mapMarkers.length > 0) {

        const group = L.featureGroup(mapMarkers);

        map.fitBounds(
            group.getBounds().pad(0.15)
        );

    }

    setTimeout(() => {
        map.invalidateSize();
    }, 300);

}


// =====================================
// BLOOD BANK BUTTON
// =====================================

const bloodBankButton =
    document.getElementById("bloodBankButton");

if (bloodBankButton) {

    bloodBankButton.addEventListener("click", function () {

        findNearbyPlaces("Blood Bank");

    });

}


// =====================================
// HOSPITAL BUTTON
// =====================================

const hospitalButton =
    document.getElementById("hospitalButton");

if (hospitalButton) {

    hospitalButton.addEventListener("click", function () {

        findNearbyPlaces("Hospital");

    });

}


        
  
        


// =====================================
// ADMIN LOGIN AND DASHBOARD
// =====================================

const adminLoginForm = document.getElementById("adminLoginForm");

async function loadAdminDashboard() {
    try {
        const data = await apiRequest("/admin-dashboard");

        const dashboard = document.getElementById("adminDashboard");
        const loginSection = document.getElementById("admin");

        loginSection.style.display = "none";
        dashboard.style.display = "block";

        const donors = data.donors || [];
        const requests = data.requests || [];

        document.getElementById("adminTotalDonors").textContent =
            donors.length;

        document.getElementById("adminTotalRequests").textContent =
            requests.length;

        // DISPLAY ALL DONORS
        const donorList = document.getElementById("adminDonorList");
        donorList.innerHTML = "";

        if (donors.length === 0) {
            donorList.textContent = "No registered donors.";
        }

        donors.forEach(donor => {
            const card = document.createElement("div");
            card.className = "donor-card";

            const details = document.createElement("p");
            details.textContent =
                "Name: " + (donor.name || "-") +
                " | Blood Group: " + (donor.blood_group || "-") +
                " | Phone: " + (donor.phone || "-") +
                " | Location: " + (donor.location || "-");

            card.appendChild(details);
            donorList.appendChild(card);
        });

        // DISPLAY ALL EMERGENCY REQUESTS
        const requestList = document.getElementById("adminRequestList");
        requestList.innerHTML = "";

        if (requests.length === 0) {
            requestList.textContent = "No emergency requests.";
        }

        requests.forEach(request => {
            const card = document.createElement("div");
            card.className = "request-card";

            const details = document.createElement("p");
            details.textContent =
                "Patient: " + (request.patient || "-") +
                " | Blood Group: " + (request.blood_group || "-") +
                " | Hospital: " + (request.hospital || "-") +
                " | Location: " + (request.location || "-") +
                " | Contact: " + (request.contact || "-") +
                " | Status: " + (request.status || "Pending");

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete Completed Request";
            deleteButton.className = "delete-request-button";

            deleteButton.addEventListener("click", async function () {
                if (!confirm("Has this request been completed? Delete it?")) {
                    return;
                }

                try {
                    await apiRequest("/emergency-request/" + request.id, {
                        method: "DELETE"
                    });

                    card.remove();
                    document.getElementById("adminTotalRequests").textContent =
                        requestList.querySelectorAll(".request-card").length;

                    if (!requestList.querySelector(".request-card")) {
                        requestList.textContent = "No emergency requests.";
                    }

                } catch (error) {
                    alert(error.message);
                }
            });

            card.append(details, deleteButton);
            requestList.appendChild(card);
        });

        return true;

    } catch (error) {
        return false;
    }
}


// ADMIN LOGIN
if (adminLoginForm) {
    adminLoginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const username =
            document.getElementById("adminUsername").value.trim();

        const password =
            document.getElementById("adminPassword").value;

        try {
            const result = await apiRequest("/admin-login", {
                method: "POST",
                body: JSON.stringify({
                    username: username,
                    password: password
                })
            });

            showMessage("adminLoginMessage", result.message, true);
            adminLoginForm.reset();

            const loaded = await loadAdminDashboard();

            if (!loaded) {
                showMessage(
                    "adminLoginMessage",
                    "Login succeeded, but dashboard could not load."
                );
            }

        } catch (error) {
            showMessage("adminLoginMessage", error.message);
        }
    });
}


// ADMIN LOGOUT
const adminLogoutButton =
    document.getElementById("adminLogoutButton");

if (adminLogoutButton) {
    adminLogoutButton.addEventListener("click", async function () {
        try {
            const result = await apiRequest("/admin-logout", {
                method: "POST",
                body: JSON.stringify({})
            });

            document.getElementById("adminDashboard").style.display = "none";
            document.getElementById("admin").style.display = "block";

            showMessage("adminLoginMessage", result.message, true);

        } catch (error) {
            alert(error.message);
        }
    });
}
// =====================================
// INITIAL PAGE SETUP
// =====================================

document.addEventListener("DOMContentLoaded", async function () {
    initializeMap();
    await loadProfile();
    await loadAdminDashboard();
});