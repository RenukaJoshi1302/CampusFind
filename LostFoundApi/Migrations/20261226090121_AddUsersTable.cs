
using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LostFoundApi.Migrations
{
    public partial class AddUsersTable : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Create only the Users table.
            // Items already exists in our database.

            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),

                    FullName = table.Column<string>(type: "TEXT", nullable: false),

                    Email = table.Column<string>(type: "TEXT", nullable: false),

                    PasswordHash = table.Column<string>(type: "TEXT", nullable: false),

                    Role = table.Column<string>(type: "TEXT", nullable: false),

                    IsEmailVerified = table.Column<bool>(type: "INTEGER", nullable: false),

                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                });

            // Ensure every email address is unique.
            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Rollback only the Users table.
            // Never delete the existing Items table.

            migrationBuilder.DropTable(
                name: "Users");
        }
    }
}
