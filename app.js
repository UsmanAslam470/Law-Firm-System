const fallbackDb = {
  expertises: [
    { id: 1, title: "Criminal Defense", description: "Specialized handling of corporate crimes, sessions trials, and bail applications." },
    { id: 2, title: "Civil & Property Law", description: "Focus on land acquisition disputes, inheritance, injunctions, and stay orders." },
    { id: 3, title: "Corporate & Taxation", description: "Tax filing appeals, constitutional writ challenges, corporate drafting, and governance." },
    { id: 4, title: "Family Law", description: "Khula, custody, guardianship, maintenance, and family court proceedings." }
  ],
  users: [],
  clients: [],
  cases: [],
  caseDiary: [],
  finances: []
};

const courts = [
  "Supreme Court of Pakistan",
  "Lahore High Court",
  "Sindh High Court",
  "Peshawar High Court",
  "Balochistan High Court",
  "Islamabad High Court",
  "District & Sessions Court",
  "Civil Court",
  "Banking Court",
  "NAB Tribunal",
  "Anti-Terrorism Court",
  "Family Court"
];

const categoryExpertise = {
  Criminal: "Criminal Defense",
  Civil: "Civil & Property Law",
  Corporate: "Corporate & Taxation",
  Tax: "Corporate & Taxation",
  Constitutional: "Corporate & Taxation",
  Family: "Family Law"
};

const retainerByCategory = {
  Criminal: 150000,
  Civil: 80000,
  Corporate: 120000,
  Tax: 100000,
  Constitutional: 180000,
  Family: 50000
};

const courtFeeMultiplier = {
  "Supreme Court of Pakistan": 1.5,
  "Lahore High Court": 1.25,
  "Sindh High Court": 1.25,
  "Peshawar High Court": 1.25,
  "Balochistan High Court": 1.25,
  "Islamabad High Court": 1.25,
  "District & Sessions Court": 1,
  "Civil Court": 0.85,
  "Banking Court": 1.1,
  "NAB Tribunal": 1.35,
  "Anti-Terrorism Court": 1.4,
  "Family Court": 0.8
};

let db = structuredClone(fallbackDb);
let apiOnline = false;
let currentLawyerId = null;
let currentLawyerToken = "";

const rupee = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  maximumFractionDigits: 0
});

function $(selector) {
  return document.querySelector(selector);
}

function byId(collection, id) {
  return collection.find(item => Number(item.id) === Number(id));
}

function clientName(clientId) {
  const client = byId(db.clients, clientId);
  return client ? `${client.firstName} ${client.lastName}` : "Unknown Client";
}

function lawyerName(userId) {
  const lawyer = byId(db.users, userId);
  return lawyer ? lawyer.fullName : "Unassigned";
}

function expertiseTitle(expertiseId) {
  const expertise = byId(db.expertises, expertiseId);
  return expertise ? expertise.title : "Not applicable";
}

async function loadFromApi() {
  try {
    const response = await fetch("/api/bootstrap");
    if (!response.ok) {
      throw new Error("API returned an error");
    }
    db = await response.json();
    apiOnline = true;
  } catch (error) {
    apiOnline = false;
    console.warn("Using fallback data because the API is not available.", error);
  }
}

function renderAll() {
  renderMetrics();
  renderExpertises();
  renderUsers();
  renderClients();
  renderCases();
  renderDiary();
  renderLawyerLogin();
  renderLawyerHearings();
  renderLawyerPayments();
  renderFinances();
  renderControls();
  renderMatch();
}

function renderMetrics() {
  const activeCases = db.cases.filter(item => item.status === "Active").length;
  const hearingsThisMonth = db.caseDiary.filter(item => String(item.hearingDate).startsWith("2026-05")).length;
  const outstanding = db.finances
    .filter(item => item.paymentStatus !== "Paid")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  $("#activeCaseCount").textContent = activeCases;
  $("#clientCount").textContent = db.clients.length;
  $("#hearingCount").textContent = hearingsThisMonth;
  $("#outstandingAmount").textContent = rupee.format(outstanding);
}

function renderExpertises() {
  $("#expertiseCards").innerHTML = db.expertises.map(expertise => `
    <article class="expertise-card">
      <strong>${expertise.title}</strong>
      <p>${expertise.description || "No description recorded."}</p>
    </article>
  `).join("");
}

function renderUsers() {
  $("#usersTable").innerHTML = db.users.map(user => `
    <tr>
      <td><strong>${user.fullName}</strong><br>${user.username}</td>
      <td>${user.role}</td>
      <td>${expertiseTitle(user.expertiseId)}</td>
      <td>${user.email}</td>
      <td>${user.phone || "Not recorded"}</td>
      <td class="status-${String(user.status).toLowerCase()}">${user.status}</td>
    </tr>
  `).join("");
}

function renderClients() {
  $("#clientsTable").innerHTML = db.clients.map(client => `
    <tr>
      <td><strong>${client.firstName} ${client.lastName}</strong><br>${client.email || "No email on file"}</td>
      <td>${client.cnic}</td>
      <td>${client.phone}</td>
      <td>${client.profession || "Not recorded"}</td>
      <td>${client.address}</td>
    </tr>
  `).join("");
}

function renderCases() {
  const court = $("#courtFilter").value || "All";
  const status = $("#statusFilter").value || "All";
  const rows = db.cases.filter(item => {
    const courtOk = court === "All" || item.courtTier === court;
    const statusOk = status === "All" || item.status === status;
    return courtOk && statusOk;
  });

  $("#casesTable").innerHTML = rows.map(item => `
    <tr>
      <td><strong>${item.caseNumber}/${item.caseYear}</strong><br>${clientName(item.clientId)}</td>
      <td>${item.caseTitle}</td>
      <td>${item.courtTier}<br><span class="badge">${item.benchType}</span></td>
      <td>${item.caseCategory}</td>
      <td>${item.opposingParty}<br>${item.opposingCounsel || ""}</td>
      <td>${lawyerName(item.assignedLawyerId)}</td>
      <td>${item.stage}<br><span class="status-${String(item.status).toLowerCase()}">${item.status}</span></td>
    </tr>
  `).join("");
}

function renderDiary() {
  const sorted = [...db.caseDiary].sort((a, b) => `${a.hearingDate} ${a.hearingTime}`.localeCompare(`${b.hearingDate} ${b.hearingTime}`));
  $("#diaryTimeline").innerHTML = sorted.map(item => {
    const linkedCase = byId(db.cases, item.caseId);
    return `
      <article class="timeline-item">
        <div class="timeline-date">
          ${formatDate(item.hearingDate)}<br>
          <span class="badge">${item.hearingTime}</span>
        </div>
        <div class="timeline-body">
          <strong>${linkedCase ? linkedCase.caseTitle : "Deleted case"}</strong>
          <p>${item.courtRoom || "Courtroom pending"} - ${item.judgeName} - Fixed for ${item.fixedFor}</p>
          <p>${item.interimOrder || "No interim order recorded."}</p>
          <span class="status-${String(item.attendanceStatus).toLowerCase().replaceAll(" ", "-")}">${item.attendanceStatus}</span>
        </div>
      </article>
    `;
  }).join("");
}

function renderFinances() {
  $("#financesTable").innerHTML = db.finances.map(item => `
    <tr>
      <td>${byId(db.cases, item.caseId)?.caseNumber || "Unknown case"}</td>
      <td>${item.transactionType}</td>
      <td>${item.description}</td>
      <td><strong>${rupee.format(Number(item.amount))}</strong></td>
      <td class="${paymentClass(item.paymentStatus)}">${item.paymentStatus}</td>
      <td>${formatDate(item.transactionDate)}</td>
    </tr>
  `).join("");
}

function renderLawyerLogin() {
  const lawyers = db.users.filter(user => user.role !== "Munshi" && user.status === "Active");
  $("#lawyerLogin").innerHTML = lawyers.map(user => `
    <option value="${user.id}" ${Number(user.id) === Number(currentLawyerId) ? "selected" : ""}>
      ${user.fullName} - ${expertiseTitle(user.expertiseId)}
    </option>
  `).join("");

  const lawyer = byId(db.users, currentLawyerId);
  if (lawyer && currentLawyerToken) {
    $("#lawyerSession").className = "result-box success";
    $("#lawyerSession").innerHTML = `<strong>Logged in:</strong> ${lawyer.fullName}. You can update hearing dates and payments only for cases assigned to you.`;
  } else {
    $("#lawyerSession").className = "result-box neutral";
    $("#lawyerSession").textContent = "Login as a lawyer to view and update your assigned cases.";
  }
}

function renderLawyerHearings() {
  const table = $("#lawyerHearingsTable");
  if (!currentLawyerId || !currentLawyerToken) {
    table.innerHTML = `<tr><td colspan="5">No lawyer logged in.</td></tr>`;
    return;
  }

  const rows = db.caseDiary
    .map(diary => ({ diary, caseRecord: byId(db.cases, diary.caseId) }))
    .filter(item => Number(item.caseRecord?.assignedLawyerId) === Number(currentLawyerId));

  if (rows.length === 0) {
    table.innerHTML = `<tr><td colspan="5">No assigned hearing records found.</td></tr>`;
    return;
  }

  table.innerHTML = rows.map(({ diary, caseRecord }) => `
    <tr>
      <td><strong>${caseRecord.caseNumber}</strong><br>${caseRecord.caseTitle}</td>
      <td>${formatDate(diary.hearingDate)}<br><span class="badge">${diary.hearingTime}</span></td>
      <td>${diary.fixedFor}</td>
      <td><input type="date" class="hearing-date-input" data-diary-id="${diary.id}" value="${String(diary.hearingDate).slice(0, 10)}"></td>
      <td><button class="primary-button hearing-action" data-diary-id="${diary.id}">Update Date</button></td>
    </tr>
  `).join("");
}

function renderLawyerPayments() {
  const table = $("#lawyerPaymentsTable");
  if (!currentLawyerId || !currentLawyerToken) {
    table.innerHTML = `<tr><td colspan="6">No lawyer logged in.</td></tr>`;
    return;
  }

  const rows = db.finances
    .map(finance => ({ finance, caseRecord: byId(db.cases, finance.caseId) }))
    .filter(item => Number(item.caseRecord?.assignedLawyerId) === Number(currentLawyerId));

  if (rows.length === 0) {
    table.innerHTML = `<tr><td colspan="6">No assigned payment records found.</td></tr>`;
    return;
  }

  table.innerHTML = rows.map(({ finance, caseRecord }) => {
    const isPaid = finance.paymentStatus === "Paid";
    const canPartial = finance.paymentStatus === "Unpaid";
    return `
      <tr>
        <td><strong>${caseRecord.caseNumber}</strong><br>${caseRecord.caseTitle}</td>
        <td>${clientName(caseRecord.clientId)}</td>
        <td>${finance.description}</td>
        <td><strong>${rupee.format(Number(finance.amount))}</strong></td>
        <td class="${paymentClass(finance.paymentStatus)}">${finance.paymentStatus}</td>
        <td>
          ${isPaid
            ? `<span class="badge">Paid</span>`
            : `<div class="action-stack">
                ${canPartial ? `<button class="ghost-button payment-action" data-status="Partially Paid" data-finance-id="${finance.id}">Mark Partial</button>` : ""}
                <button class="primary-button payment-action" data-status="Paid" data-finance-id="${finance.id}">Mark Paid</button>
              </div>`}
        </td>
      </tr>
    `;
  }).join("");
}

async function updatePaymentStatus(financeId, paymentStatus) {
  if (!apiOnline) {
    alert("Start the backend server first so payment status can be saved to MySQL.");
    return;
  }

  const response = await fetch(`/api/finances/${financeId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: currentLawyerToken, paymentStatus })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unable to update payment." }));
    if (response.status === 401) {
      clearLawyerSession();
    }
    alert(error.message || "Unable to update payment.");
    return;
  }

  await loadFromApi();
  renderAll();
}

async function loginLawyer() {
  if (!apiOnline) {
    alert("Start the backend server first so lawyers can sign in.");
    return;
  }

  const password = $("#lawyerPassword").value;
  const response = await fetch("/api/lawyer-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lawyerId: Number($("#lawyerLogin").value),
      password
    })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unable to sign in." }));
    alert(error.message || "Unable to sign in.");
    return;
  }

  const session = await response.json();
  currentLawyerId = Number(session.lawyer.id);
  currentLawyerToken = session.token;
  $("#lawyerPassword").value = "";
  renderLawyerLogin();
  renderLawyerHearings();
  renderLawyerPayments();
}

async function updateHearingDate(diaryId, hearingDate) {
  if (!apiOnline) {
    alert("Start the backend server first so hearing dates can be saved to MySQL.");
    return;
  }

  const response = await fetch(`/api/case-diary/${diaryId}/hearing-date`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: currentLawyerToken, hearingDate })
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unable to update hearing date." }));
    if (response.status === 401) {
      clearLawyerSession();
    }
    alert(error.message || "Unable to update hearing date.");
    return;
  }

  await loadFromApi();
  renderAll();
}

function renderControls() {
  const courtFilter = $("#courtFilter");
  if (courtFilter.options.length === 1) {
    courts.forEach(court => courtFilter.add(new Option(court, court)));
  }

  const modalCourt = $("#modalCourt");
  if (modalCourt.options.length === 0) {
    courts.forEach(court => modalCourt.add(new Option(court, court)));
  }

  $("#modalClient").innerHTML = db.clients.map(client => `<option value="${client.id}">${client.firstName} ${client.lastName}</option>`).join("");
}

function renderMatch() {
  const category = $("#categorySelect").value;
  const desiredExpertise = categoryExpertise[category];
  const expertise = db.expertises.find(item => item.title === desiredExpertise);
  const lawyers = db.users.filter(user => user.status === "Active" && Number(user.expertiseId) === Number(expertise?.id));

  $("#matchResult").innerHTML = lawyers.length
    ? `<strong>${desiredExpertise}</strong><br>Recommended: ${lawyers.map(user => user.fullName).join(", ")}`
    : `<strong>No exact match found.</strong><br>Assign a senior partner manually.`;
}

function getRecommendedLawyer(category) {
  const desiredExpertise = categoryExpertise[category];
  const expertise = db.expertises.find(item => item.title === desiredExpertise);
  return db.users.find(user => user.status === "Active" && Number(user.expertiseId) === Number(expertise?.id));
}

function estimateRetainer(category, courtTier) {
  const baseAmount = retainerByCategory[category] || 75000;
  const multiplier = courtFeeMultiplier[courtTier] || 1;
  return Math.round(baseAmount * multiplier);
}

function hearingEstimate(category) {
  if (category === "Criminal") return "Within 3 days";
  if (category === "Family") return "Within 5 days";
  if (category === "Constitutional") return "Within 7 days";
  return "Within 10 days";
}

function renderCaseEstimate() {
  const category = $("#modalCategory").value;
  const courtTier = $("#modalCourt").value;
  const lawyer = getRecommendedLawyer(category);

  $("#estimateLawyer").textContent = lawyer ? lawyer.fullName : "Manual assignment needed";
  $("#estimateRetainer").textContent = rupee.format(estimateRetainer(category, courtTier));
  $("#estimateHearing").textContent = hearingEstimate(category);
}

function screenConflict() {
  const value = $("#conflictInput").value.trim().toLowerCase();
  const box = $("#conflictResult");
  if (!value) {
    box.className = "result-box neutral";
    box.textContent = "Enter an opposing party to check against active clients.";
    return;
  }

  const match = db.clients.find(client => {
    const name = `${client.firstName} ${client.lastName}`.toLowerCase();
    return name.includes(value) || value.includes(name);
  });

  if (match) {
    box.className = "result-box danger";
    box.innerHTML = `<strong>Conflict alert:</strong> ${match.firstName} ${match.lastName} is already an active client with CNIC ${match.cnic}.`;
  } else {
    box.className = "result-box success";
    box.innerHTML = "<strong>No active-client conflict found.</strong> You can continue intake review.";
  }
}

async function submitCase(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const payload = {
    clientId: Number(form.get("clientId")),
    caseNumber: form.get("caseNumber"),
    caseYear: Number(form.get("caseYear")),
    caseTitle: form.get("caseTitle"),
    courtTier: form.get("courtTier"),
    caseCategory: form.get("caseCategory"),
    opposingParty: form.get("opposingParty"),
    stage: form.get("stage")
  };

  if (!apiOnline) {
    alert("Start the backend server first so the case can be saved to MySQL.");
    return;
  }

  const response = await fetch("/api/cases", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unable to save case." }));
    alert(error.message || "Unable to save case.");
    return;
  }

  $("#caseDialog").close();
  event.currentTarget.reset();
  await loadFromApi();
  renderAll();
}

async function submitClient(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const payload = {
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    cnic: form.get("cnic"),
    phone: form.get("phone"),
    email: form.get("email"),
    address: form.get("address"),
    profession: form.get("profession")
  };

  if (!apiOnline) {
    alert("Start the backend server first so the client can be saved to MySQL.");
    return;
  }

  const response = await fetch("/api/clients", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: "Unable to save client." }));
    alert(error.message || "Unable to save client.");
    return;
  }

  $("#clientDialog").close();
  event.currentTarget.reset();
  await loadFromApi();
  renderAll();
}

function clearLawyerSession() {
  currentLawyerId = null;
  currentLawyerToken = "";
  renderLawyerLogin();
  renderLawyerHearings();
  renderLawyerPayments();
}

function formatDate(value) {
  return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function paymentClass(status) {
  if (status === "Paid") return "status-paid";
  if (status === "Partially Paid") return "status-partial";
  return "status-unpaid";
}

document.addEventListener("DOMContentLoaded", async () => {
  await loadFromApi();
  renderAll();

  $("#conflictInput").addEventListener("input", screenConflict);
  $("#categorySelect").addEventListener("change", renderMatch);
  $("#courtFilter").addEventListener("change", renderCases);
  $("#statusFilter").addEventListener("change", renderCases);
  $("#loginLawyerBtn").addEventListener("click", loginLawyer);
  $("#lawyerPaymentsTable").addEventListener("click", event => {
    const button = event.target.closest(".payment-action");
    if (button) {
      updatePaymentStatus(button.dataset.financeId, button.dataset.status);
    }
  });
  $("#lawyerHearingsTable").addEventListener("click", event => {
    const button = event.target.closest(".hearing-action");
    if (!button) return;
    const input = document.querySelector(`.hearing-date-input[data-diary-id="${button.dataset.diaryId}"]`);
    updateHearingDate(button.dataset.diaryId, input.value);
  });
  $("#modalCategory").addEventListener("change", renderCaseEstimate);
  $("#modalCourt").addEventListener("change", renderCaseEstimate);
  $("#openCaseModal").addEventListener("click", () => {
    renderCaseEstimate();
    $("#caseDialog").showModal();
  });
  $("#openClientModal").addEventListener("click", () => $("#clientDialog").showModal());
  $("#caseForm").addEventListener("submit", submitCase);
  $("#clientForm").addEventListener("submit", submitClient);
  $("#refreshBtn").addEventListener("click", async () => {
    await loadFromApi();
    renderAll();
    screenConflict();
  });

  document.querySelectorAll(".dialog-close").forEach(button => {
    button.addEventListener("click", () => {
      const dialog = document.getElementById(button.dataset.dialog);
      dialog.close();
    });
  });

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active"));
      link.classList.add("active");
    });
  });
});
