// The late fee on an overdue invoice.
//
// Reads the invoice from the billing API and charges interest on what is still
// owed for every day past the grace period, at an annual rate, up to a cap.

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;

namespace Billing.Fees;

public enum FeeStatus { FeeDue, FeeCapped, InGrace, NotDue, NotFound }

public sealed record Invoice(string Id, string Status, long AmountRemaining, string Currency, int DaysPastDue);

public sealed record LateFee(FeeStatus Status, decimal? Fee = null, decimal? Owed = null);

public static class LateFees
{
    private static readonly Regex InvoiceId = new("^in_[A-Za-z0-9]{8,24}$");

    public static HttpClient BillingClient()
    {
        var client = new HttpClient { BaseAddress = new Uri("https://billing.internal.example/v1/") };
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", Environment.GetEnvironmentVariable("BILLING_API_KEY"));
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        return client;
    }

    public static async Task<LateFee> AssessAsync(
        string invoiceId,
        decimal annualRate = 0.18m,
        int graceDays = 10,
        decimal maxFee = 50m,
        HttpClient? billing = null)
    {
        if (!InvoiceId.IsMatch(invoiceId))
            throw new ArgumentException($"not an invoice id: {invoiceId}", nameof(invoiceId));

        billing ??= BillingClient();
        using var response = await billing.GetAsync($"invoices/{invoiceId}");
        if (response.StatusCode == HttpStatusCode.NotFound)
            return new LateFee(FeeStatus.NotFound);
        response.EnsureSuccessStatusCode();
        var invoice = await response.Content.ReadFromJsonAsync<Invoice>()
            ?? throw new InvalidOperationException($"no invoice in the answer for {invoiceId}");

        if (invoice.Status != "open" || invoice.AmountRemaining <= 0)
            return new LateFee(FeeStatus.NotDue);

        var owed = invoice.AmountRemaining / 100m;
        var days = invoice.DaysPastDue - graceDays;
        if (days <= 0)
            return new LateFee(FeeStatus.InGrace, 0m, owed);

        var fee = Math.Round(owed * annualRate * days / 365m, 2);
        if (fee > maxFee)
            return new LateFee(FeeStatus.FeeCapped, maxFee, owed + maxFee);
        return new LateFee(FeeStatus.FeeDue, fee, owed + fee);
    }
}
