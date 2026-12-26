
using Microsoft.EntityFrameworkCore;
using LostFoundApi.Models;

namespace LostFoundApi.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options)
            : base(options)
        {
        }

        public DbSet<LostFoundItem> Items { get; set; }
    }
}
