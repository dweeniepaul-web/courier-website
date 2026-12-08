const supabaseConfig = window.SUPABASE_CONFIG;

async function callSupabaseRpc(functionName, parameters) {
  const response = await fetch(
    `${supabaseConfig.url}/rest/v1/rpc/${functionName}`,
    {
      method: "POST",
      headers: {
        apikey: supabaseConfig.anonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(parameters)
    }
  );

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Supabase rejected the project URL or public key (HTTP 401)."
      );
    }

    if (response.status === 404) {
      throw new Error(
        "The courier database functions are missing. Run the courier migration in Supabase."
      );
    }

    throw new Error(`Supabase request failed (HTTP ${response.status}).`);
  }

  return response.json();
}

async function trackPackage() {
  const number = document
    .getElementById("trackingNumber")
    .value.trim();
  const result = document.getElementById("trackingResult");

  if (!number) {
    result.textContent = "Please enter a tracking number.";
    return;
  }

  result.textContent = "Checking tracking status...";

  try {
    const matches = await callSupabaseRpc("track_delivery", {
      p_tracking_number: number
    });

    if (!matches.length) {
      result.textContent =
        "Tracking number not found. Please check and try again.";
      return;
    }

    const statusLabels = {
      received: "Booking received",
      in_transit: "In transit",
      out_for_delivery: "Out for delivery",
      delivered: "Delivered",
      exception: "Delivery exception"
    };
    const status = statusLabels[matches[0].status] || matches[0].status;
    result.textContent = `Your package status: ${status}.`;
  } catch (error) {
    console.error("Could not retrieve package tracking status.", error);
    result.textContent =
      "We couldn't check your package status. Please try again later.";
  }
}

document.getElementById("bookingForm")
  .addEventListener("submit", async function(event) {
    event.preventDefault();

    const submitButton = this.querySelector('button[type="submit"]');
    const result = document.getElementById("bookingResult");
    const sender = document.getElementById("sender").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const pickup = document.getElementById("pickup").value.trim();
    const destination = document.getElementById("destination").value.trim();
    const parcel = document.getElementById("parcel").value.trim();

    submitButton.disabled = true;
    result.textContent = "Submitting your booking...";

    try {
      const booking = await callSupabaseRpc("create_delivery_booking", {
        p_sender_name: sender,
        p_phone: phone,
        p_pickup_location: pickup,
        p_destination: destination,
        p_parcel_description: parcel
      });

      result.textContent =
        `Booking received. Your tracking number is ${booking.tracking_number}.`;
      this.reset();
    } catch (error) {
      console.error("Could not submit delivery booking.", error);
      result.textContent = error instanceof Error
        ? error.message
        : "We couldn't submit your booking. Please try again later.";
    } finally {
      submitButton.disabled = false;
    }
  });
