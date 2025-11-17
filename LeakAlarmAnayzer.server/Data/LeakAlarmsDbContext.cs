using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection.Emit;
using System.Text;
using System.Threading.Tasks;

namespace Data
{
    public class LeakAlarmsDbContext : DbContext
    {
        public LeakAlarmsDbContext(DbContextOptions<LeakAlarmsDbContext> options)
        : base(options)
        {
        }



        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<LeaksInfo>().ToTable("LeakAlarmsTable");

            modelBuilder.Entity<LeaksInfo>().Property(x => x.Id).HasColumnName("Id");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.Model).HasColumnName("Model");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.VBS).HasColumnName("VBS");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.VbsAvgPeriod).HasColumnName("Avg. Period");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.LeakSize).HasColumnName("Leak Size");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.LeakDistance).HasColumnName("Mile Post");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.LeakLeg).HasColumnName("LeakLeg");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.LeakStartTime).HasColumnName("StartDate");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.LeakEndTime).HasColumnName("EndDate");
            modelBuilder.Entity<LeaksInfo>().Property(x => x.IsAnalyzed).HasColumnName("IsAnalyzed");
            // Add other mappings as needed
        }

        public DbSet<LeaksInfo> LeakAlarms { get; set; }
    }
}
