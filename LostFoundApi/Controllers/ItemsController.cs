
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using LostFoundApi.Data;
using LostFoundApi.Models;

namespace LostFoundApi.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ItemsController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IWebHostEnvironment _environment;

        private const long MaxImageSize = 5 * 1024 * 1024;

        private static readonly string[] AllowedStatuses =
        {
            "Available", "Claimed", "Returned"
        };

        public ItemsController(
            AppDbContext context,
            IWebHostEnvironment environment)
        {
            _context = context;
            _environment = environment;
        }

        private static string NormalizeStatus(string? status)
        {
            return status switch
            {
                "Open" => "Available",
                "Resolved" => "Returned",
                null or "" => "Available",
                _ => status
            };
        }

        private string GetUploadsFolder()
        {
            string webRoot = _environment.WebRootPath
                ?? Path.Combine(_environment.ContentRootPath, "wwwroot");

            string folder = Path.Combine(webRoot, "uploads");
            Directory.CreateDirectory(folder);

            return folder;
        }

        private static async Task<string?> GetImageExtension(IFormFile image)
        {
            byte[] header = new byte[12];

            await using var stream = image.OpenReadStream();
            int read = await stream.ReadAsync(header.AsMemory(0, 12));

            if (read >= 3 &&
                header[0] == 0xFF &&
                header[1] == 0xD8 &&
                header[2] == 0xFF)
                return ".jpg";

            if (read >= 8 &&
                header[0] == 0x89 &&
                header[1] == 0x50 &&
                header[2] == 0x4E &&
                header[3] == 0x47 &&
                header[4] == 0x0D &&
                header[5] == 0x0A &&
                header[6] == 0x1A &&
                header[7] == 0x0A)
                return ".png";

            if (read >= 12 &&
                header[0] == 'R' &&
                header[1] == 'I' &&
                header[2] == 'F' &&
                header[3] == 'F' &&
                header[8] == 'W' &&
                header[9] == 'E' &&
                header[10] == 'B' &&
                header[11] == 'P')
                return ".webp";

            return null;
        }

        private async Task<string?> SaveImage(IFormFile? image)
        {
            if (image == null || image.Length == 0)
                return null;

            if (image.Length > MaxImageSize)
                throw new InvalidOperationException(
                    "Image size must not exceed 5 MB.");

            string? extension = await GetImageExtension(image);

            if (extension == null)
                throw new InvalidOperationException(
                    "Only valid JPG, PNG, and WEBP images are allowed.");

            string fileName = $"{Guid.NewGuid()}{extension}";
            string filePath = Path.Combine(GetUploadsFolder(), fileName);

            await using var stream = new FileStream(
                filePath, FileMode.CreateNew);

            await image.CopyToAsync(stream);

            return $"/uploads/{fileName}";
        }

        private void DeleteImageFile(string? imageUrl)
        {
            if (string.IsNullOrWhiteSpace(imageUrl))
                return;

            string fileName = Path.GetFileName(imageUrl);

            if (string.IsNullOrWhiteSpace(fileName))
                return;

            string path = Path.Combine(GetUploadsFolder(), fileName);

            if (System.IO.File.Exists(path))
                System.IO.File.Delete(path);
        }

        // GET: api/items
        [HttpGet]
        public async Task<ActionResult<IEnumerable<LostFoundItem>>> GetItems(
            string? search,
            string? type,
            string? category,
            string? status)
        {
            var query = _context.Items.AsQueryable();

            if (!string.IsNullOrWhiteSpace(search))
            {
                query = query.Where(item =>
                    item.Title.Contains(search) ||
                    item.Description.Contains(search) ||
                    item.Location.Contains(search));
            }

            if (!string.IsNullOrWhiteSpace(type) && type != "All")
                query = query.Where(item => item.Type == type);

            if (!string.IsNullOrWhiteSpace(category) && category != "All")
                query = query.Where(item => item.Category == category);

            if (!string.IsNullOrWhiteSpace(status) && status != "All")
                query = query.Where(item => item.Status == status);

            var items = await query
                .OrderByDescending(item => item.DateReported)
                .ToListAsync();

            bool changed = false;

            foreach (var item in items)
            {
                string normalized = NormalizeStatus(item.Status);

                if (item.Status != normalized)
                {
                    item.Status = normalized;
                    changed = true;
                }
            }

            if (changed)
                await _context.SaveChangesAsync();

            return Ok(items);
        }

        // GET: api/items/1
        [HttpGet("{id}")]
        public async Task<ActionResult<LostFoundItem>> GetItem(int id)
        {
            var item = await _context.Items.FindAsync(id);

            if (item == null)
                return NotFound();

            return Ok(item);
        }

        // POST: api/items
        // Image is optional.
        [HttpPost]
        [RequestSizeLimit(6 * 1024 * 1024)]
        public async Task<ActionResult<LostFoundItem>> AddItem(
            [FromForm] LostFoundItem item,
            [FromForm] IFormFile? image)
        {
            if (item.Type != "Lost" && item.Type != "Found")
                return BadRequest("Type must be Lost or Found.");

            string? imageUrl = null;

            try
            {
                imageUrl = await SaveImage(image);

                item.Id = 0;
                item.DateReported = DateTime.UtcNow;
                item.Status = "Available";
                item.ImageUrl = imageUrl;

                _context.Items.Add(item);
                await _context.SaveChangesAsync();

                return CreatedAtAction(
                    nameof(GetItem),
                    new { id = item.Id },
                    item);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
            catch
            {
                DeleteImageFile(imageUrl);
                throw;
            }
        }

        // PUT: api/items/1
        // Updates report details and preserves the existing image.
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateItem(
            int id,
            [FromBody] LostFoundItem updatedItem)
        {
            var item = await _context.Items.FindAsync(id);

            if (item == null)
                return NotFound();

            if (updatedItem.Type != "Lost" &&
                updatedItem.Type != "Found")
                return BadRequest("Type must be Lost or Found.");

            string newStatus = NormalizeStatus(updatedItem.Status);

            if (!AllowedStatuses.Contains(newStatus))
                return BadRequest(
                    "Status must be Available, Claimed, or Returned.");

            item.Title = updatedItem.Title;
            item.Description = updatedItem.Description;
            item.Category = updatedItem.Category;
            item.Type = updatedItem.Type;
            item.Location = updatedItem.Location;
            item.ContactInfo = updatedItem.ContactInfo;
            item.Status = newStatus;

            await _context.SaveChangesAsync();

            return NoContent();
        }

        // DELETE: api/items/1
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteItem(int id)
        {
            var item = await _context.Items.FindAsync(id);

            if (item == null)
                return NotFound();

            string? imageUrl = item.ImageUrl;

            _context.Items.Remove(item);
            await _context.SaveChangesAsync();

            DeleteImageFile(imageUrl);

            return NoContent();
        }
    }
}
