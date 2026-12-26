
namespace LostFoundApi.Models
{
    public class User
    {
        public int Id { get; set; }

        public string FullName { get; set; } = string.Empty;

        public string Email { get; set; } = string.Empty;

        // Never store the original password
        public string PasswordHash { get; set; } = string.Empty;

        // Student or Admin
        public string Role { get; set; } = "Student";

        // Account becomes active after email verification
        public bool IsEmailVerified { get; set; } = false;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
