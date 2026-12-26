import { useState, useEffect } from "react";
import "./App.css";

const API_URL = "http://localhost:5258/api/items";
const API_BASE_URL = "http://localhost:5258";

const initialForm = {
  Title: "",
  Description: "",
  Category: "Electronics",
  Type: "Lost",
  Location: "",
  ContactInfo: "",
};

const categories = [
  "Electronics",
  "Accessories",
  "Books",
  "Documents",
  "Personal Belongings",
  "Other",
];

const statuses = ["Available", "Claimed", "Returned"];
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function App() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(initialForm);

  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch all reports from the backend.
  const fetchItems = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error("Unable to fetch reports from the server.");
      }

      setItems(await response.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  // Reset all search and filter values.
  const resetFilters = () => {
    setSearch("");
    setTypeFilter("All");
    setCategoryFilter("All");
    setStatusFilter("All");
  };

  // Refresh reports and clear all filters.
  const handleDashboardRefresh = async () => {
    resetFilters();
    setSuccess("");
    await fetchItems();
  };

  const totalReports = items.length;
  const lostItems = items.filter((x) => x.Type === "Lost").length;
  const foundItems = items.filter((x) => x.Type === "Found").length;
  const availableItems = items.filter((x) => x.Status === "Available").length;
  const claimedItems = items.filter((x) => x.Status === "Claimed").length;
  const returnedItems = items.filter((x) => x.Status === "Returned").length;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  // Validate and preview selected image.
  const handleImageChange = (e) => {
    const selected = e.target.files[0];

    setError("");
    setSuccess("");

    if (!selected) return;

    if (!allowedImageTypes.includes(selected.type)) {
      setError("Please select a JPG, PNG, or WEBP image.");
      e.target.value = "";
      return;
    }

    if (selected.size > MAX_IMAGE_SIZE) {
      setError("Image size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    setImage(selected);
    setImagePreview(URL.createObjectURL(selected));
  };

  // Reset the report form.
  const resetForm = () => {
    setForm({ ...initialForm });
    setImage(null);
    setImagePreview("");
    setEditingId(null);

    const fileInput = document.getElementById("itemImage");
    if (fileInput) fileInput.value = "";
  };

  // Submit a new report or update an existing report.
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const wasEditing = editingId !== null;
      let response;

      if (wasEditing) {
        const existingItem = items.find((x) => x.Id === editingId);

        const updatedItem = {
          ...existingItem,
          ...form,
        };

        response = await fetch(`${API_URL}/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updatedItem),
        });
      } else {
        const formData = new FormData();

        Object.entries(form).forEach(([key, value]) => {
          formData.append(key, value);
        });

        if (image) formData.append("image", image);

        response = await fetch(API_URL, {
          method: "POST",
          body: formData,
        });
      }

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "Unable to save report.");
      }

      resetForm();
      await fetchItems();

      setSuccess(
        wasEditing
          ? "Report updated successfully."
          : "Report submitted successfully.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Load report details into the form for editing.
  const handleEdit = (item) => {
    setForm({
      Title: item.Title,
      Description: item.Description,
      Category: item.Category,
      Type: item.Type,
      Location: item.Location,
      ContactInfo: item.ContactInfo,
    });

    setEditingId(item.Id);
    setImage(null);
    setImagePreview("");

    const fileInput = document.getElementById("itemImage");
    if (fileInput) fileInput.value = "";

    setError("");
    setSuccess("");

    document.getElementById("report")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  // Update the status of a report.
  const handleStatusChange = async (item, newStatus) => {
    if (item.Status === newStatus) return;

    try {
      setUpdatingId(item.Id);
      setError("");
      setSuccess("");

      const response = await fetch(`${API_URL}/${item.Id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...item, Status: newStatus }),
      });

      if (!response.ok) {
        throw new Error((await response.text()) || "Unable to update status.");
      }

      await fetchItems();
      setSuccess(`${item.Title} status changed to ${newStatus}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  // Delete a report.
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this report?")) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      const response = await fetch(`${API_URL}/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Unable to delete report.");
      }

      if (editingId === id) resetForm();

      await fetchItems();
      setSuccess("Report deleted successfully.");
    } catch (err) {
      setError(err.message);
    }
  };

  // Apply search and filter conditions.
  const filteredItems = items.filter((item) => {
    const term = search.toLowerCase();

    const matchesSearch =
      item.Title.toLowerCase().includes(term) ||
      item.Description.toLowerCase().includes(term) ||
      item.Location.toLowerCase().includes(term);

    return (
      matchesSearch &&
      (typeFilter === "All" || item.Type === typeFilter) &&
      (categoryFilter === "All" || item.Category === categoryFilter) &&
      (statusFilter === "All" || item.Status === statusFilter)
    );
  });

  return (
    <div className="app">
      <header className="header">
        <div className="container nav">
          <a href="#home" className="brand">
            Campus<span>Find</span>
          </a>

          <nav className="nav-links">
            <a href="#home">Home</a>
            <a href="#report">Report Item</a>
            <a href="#reports">Browse Reports</a>
          </nav>

          <a href="#report" className="nav-button">
            + Report Item
          </a>
        </div>
      </header>

      <main className="container" id="home">
        <section className="hero">
          <div className="hero-content">
            <span className="hero-label">YOUR CAMPUS LOST & FOUND PORTAL</span>

            <h1>
              Lost Something?
              <br />
              <span>Let's Find It Together.</span>
            </h1>

            <p>
              Report lost belongings, share found items, and reconnect your
              campus community.
            </p>

            <div className="hero-actions">
              <a href="#report" className="hero-primary">
                Report an Item
              </a>
              <a href="#reports" className="hero-secondary">
                Browse Reports
              </a>
            </div>
          </div>

          <div className="hero-illustration">
            <div className="illustration-circle">
              <span className="illustration-icon">🔎</span>
              <span className="floating-icon">🎒</span>
              <span className="floating-icon second">📚</span>
              <span className="floating-icon third">🔑</span>
            </div>
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">OVERVIEW</span>
              <h2>Campus Dashboard</h2>
              <p>Live overview of all reported belongings.</p>
            </div>
          </div>

          <div className="dashboard-stats">
            {[
              ["📋", "Total Reports", totalReports, "total-stat"],
              ["🔍", "Lost Items", lostItems, "lost-stat"],
              ["🎒", "Found Items", foundItems, "found-stat"],
              ["🟢", "Available", availableItems, "available-stat"],
              ["🤝", "Claimed", claimedItems, "claimed-stat"],
              ["✅", "Returned", returnedItems, "returned-stat"],
            ].map(([icon, label, value, style]) => (
              <div className={`stat-card ${style}`} key={label}>
                <div className="stat-icon">{icon}</div>
                <div>
                  <p>{label}</p>
                  <h3>{value}</h3>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="form-section" id="report">
          <div className="section-heading">
            <div>
              <span className="eyebrow">CONTRIBUTE TO YOUR CAMPUS</span>
              <h2>
                {editingId !== null
                  ? "Edit Report"
                  : "Report a Lost or Found Item"}
              </h2>
              <p>Provide the details so others can help you.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="title">Item Name *</label>
                <input
                  id="title"
                  name="Title"
                  value={form.Title}
                  onChange={handleChange}
                  maxLength={100}
                  placeholder="e.g. Black wallet"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="type">Report Type *</label>
                <select
                  id="type"
                  name="Type"
                  value={form.Type}
                  onChange={handleChange}
                >
                  <option value="Lost">Lost</option>
                  <option value="Found">Found</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="category">Category *</label>
                <select
                  id="category"
                  name="Category"
                  value={form.Category}
                  onChange={handleChange}
                >
                  {categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="location">Location *</label>
                <input
                  id="location"
                  name="Location"
                  value={form.Location}
                  onChange={handleChange}
                  maxLength={150}
                  placeholder="Where was it lost or found?"
                  required
                />
              </div>

              <div className="field full">
                <label htmlFor="description">Description *</label>
                <textarea
                  id="description"
                  name="Description"
                  value={form.Description}
                  onChange={handleChange}
                  maxLength={500}
                  placeholder="Describe the item, its colour, brand, or identifying details..."
                  required
                />
              </div>

              <div className="field full">
                <label htmlFor="contact">Contact Information *</label>
                <input
                  id="contact"
                  name="ContactInfo"
                  value={form.ContactInfo}
                  onChange={handleChange}
                  maxLength={150}
                  placeholder="Enter your email or phone number"
                  required
                />
              </div>

              {editingId === null && (
                <div className="field full">
                  <label htmlFor="itemImage">
                    Item Image{" "}
                    <span className="optional-label">(Optional)</span>
                  </label>

                  <div className="upload-box">
                    <input
                      id="itemImage"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                    />

                    <label htmlFor="itemImage" className="upload-label">
                      <span className="upload-icon">📷</span>
                      <strong>Choose an image</strong>
                      <span>JPG, PNG or WEBP · Maximum 5 MB</span>
                    </label>
                  </div>

                  {imagePreview && (
                    <div className="image-preview">
                      <img src={imagePreview} alt="Selected item preview" />

                      <div className="preview-info">
                        <strong>{image?.name}</strong>
                        <span>
                          {(image.size / (1024 * 1024)).toFixed(2)} MB
                        </span>

                        <button
                          type="button"
                          className="remove-image-btn"
                          onClick={() => {
                            setImage(null);
                            setImagePreview("");

                            const input = document.getElementById("itemImage");

                            if (input) input.value = "";
                          }}
                        >
                          Remove image
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {editingId !== null && (
                <div className="field full">
                  <p className="optional-label">
                    The existing image will be preserved when you update this
                    report.
                  </p>
                </div>
              )}
            </div>

            <button type="submit" className="submit-btn" disabled={submitting}>
              {submitting
                ? "Saving..."
                : editingId !== null
                  ? "Update Report"
                  : "Submit Report →"}
            </button>

            {editingId !== null && (
              <button
                type="button"
                className="refresh-btn"
                style={{ marginLeft: "10px" }}
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </form>
        </section>

        <section className="reports" id="reports">
          <div className="reports-heading">
            <div>
              <span className="eyebrow">EXPLORE CAMPUS</span>
              <h2>Lost & Found Reports</h2>
              <p>Browse reports and check their current status.</p>
            </div>

            <button
              onClick={handleDashboardRefresh}
              className="refresh-btn"
              disabled={loading}
            >
              {loading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          <div className="filters">
            <input
              type="text"
              placeholder="Search by item, description or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="All">All Types</option>
              <option value="Lost">Lost Items</option>
              <option value="Found">Found Items</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </div>

          {error && (
            <div className="message error" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="message success" role="status">
              {success}
            </div>
          )}

          {loading && <p className="loading">Loading reports...</p>}

          {!loading && filteredItems.length === 0 && (
            <div className="empty">
              <span>🔎</span>
              <h3>No reports found</h3>
              <p>Try changing your search or filters.</p>
            </div>
          )}

          <div className="items-grid">
            {filteredItems.map((item) => (
              <article className="item-card" key={item.Id}>
                <div className="card-top">
                  <span className={`tag ${item.Type.toLowerCase()}`}>
                    {item.Type}
                  </span>

                  <span className={`status-badge ${item.Status.toLowerCase()}`}>
                    {item.Status}
                  </span>
                </div>

                {item.ImageUrl && (
                  <div className="item-image-wrapper">
                    <img
                      src={`${API_BASE_URL}${item.ImageUrl}`}
                      alt={item.Title}
                      className="item-image"
                      loading="lazy"
                    />
                  </div>
                )}

                <h3>{item.Title}</h3>
                <p className="item-description">{item.Description}</p>

                <div className="item-details">
                  <span>
                    <strong>Category:</strong> {item.Category}
                  </span>

                  <span>
                    <strong>Location:</strong> {item.Location}
                  </span>

                  <span>
                    <strong>Contact:</strong> {item.ContactInfo}
                  </span>

                  <span>
                    <strong>Reported:</strong>{" "}
                    {new Date(item.DateReported).toLocaleDateString()}
                  </span>
                </div>

                <div className="status-control">
                  <label htmlFor={`status-${item.Id}`}>
                    Update Item Status
                  </label>

                  <select
                    id={`status-${item.Id}`}
                    value={item.Status}
                    disabled={updatingId === item.Id}
                    onChange={(e) => handleStatusChange(item, e.target.value)}
                  >
                    {statuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>

                  {updatingId === item.Id && <small>Updating status...</small>}
                </div>

                <div className="card-actions" style={{ gap: "10px" }}>
                  <button
                    className="refresh-btn"
                    style={{ flex: 1 }}
                    onClick={() => handleEdit(item)}
                  >
                    Edit
                  </button>

                  <button
                    className="delete-btn"
                    style={{ flex: 1 }}
                    onClick={() => handleDelete(item.Id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>

          {!loading && filteredItems.length > 0 && (
            <p className="results-count">
              Showing {filteredItems.length} of {totalReports} reports
            </p>
          )}
        </section>
      </main>

      <footer className="footer">
        <h3>
          Campus<span>Find</span>
        </h3>

        <p>Making campus life easier, one found item at a time.</p>

        <small>
          © {new Date().getFullYear()} CampusFind. College Lost & Found Portal.
        </small>
      </footer>
    </div>
  );
}

export default App;
