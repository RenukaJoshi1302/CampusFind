
using System.ComponentModel.DataAnnotations;

namespace LostFoundApi.Models
{
    public class LostFoundItem
    {
        public int Id { get; set; }

        [Required]
        [StringLength(100)]
        public string Title { get; set; } = string.Empty;

        [Required]
        [StringLength(500)]
        public string Description { get; set; } = string.Empty;

        [Required]
        [StringLength(50)]
        public string Category { get; set; } = string.Empty;

        [Required]
        [StringLength(10)]
        public string Type { get; set; } = "Lost";

        [Required]
        [StringLength(150)]
        public string Location { get; set; } = string.Empty;

        [Required]
        [StringLength(150)]
        public string ContactInfo { get; set; } = string.Empty;

        public DateTime DateReported { get; set; } = DateTime.UtcNow;

        [Required]
        public string Status { get; set; } = "Available";

        // Optional uploaded image path
        public string? ImageUrl { get; set; }
    }
}
