import {
  formatKsh,
  getGroupSizeLabel,
  getLeadPrice,
  getPackageFeatures,
  getRolePrices,
  getServiceCategoryLabel,
  getServiceTagline,
  getSharePriceLine,
  summarizeStartingPrices,
} from "../services";
import type { ServicePackage } from "@/types";

function pkg(overrides: Partial<ServicePackage>): ServicePackage {
  return {
    id: "p",
    name: "Package",
    package_type: "regular",
    is_active: true,
    ...overrides,
  } as ServicePackage;
}

const largeParty = pkg({
  package_type: "bridal_large",
  base_bride_price: "2500.00",
  base_maid_price: "1500.00",
  base_mother_price: "500.00",
  min_maids: 5,
  max_maids: 15,
  duration_minutes: 45,
});
const brideOnly = pkg({
  package_type: "bride_only",
  base_bride_price: "3000.00",
  base_mother_price: "500.00",
});
const regular = pkg({ package_type: "regular", base_other_price: "1500.00" });

describe("service pricing helpers", () => {
  it("lists role prices in reading order, marking bridesmaids as each", () => {
    expect(getRolePrices(largeParty)).toEqual([
      { label: "Bride", amount: 2500, each: false },
      { label: "Bridesmaid", amount: 1500, each: true },
      { label: "Mother", amount: 500, each: false },
    ]);
  });

  it("skips missing, zero and unparseable prices", () => {
    expect(getRolePrices(pkg({ base_bride_price: "0", base_maid_price: "abc" }))).toEqual([]);
  });

  it("leads with the bride's price, not the cheapest role", () => {
    expect(getLeadPrice(largeParty)).toBe(2500);
    expect(getLeadPrice(regular)).toBe(1500);
    expect(getLeadPrice(pkg({}))).toBeNull();
  });

  it("formats Kenyan shillings with thousands separators", () => {
    expect(formatKsh(2500)).toBe("KSh 2,500");
    expect(formatKsh(499.6)).toBe("KSh 500");
  });

  it("builds the share price line", () => {
    expect(getSharePriceLine(largeParty)).toBe(
      "Bride KSh 2,500 · Bridesmaids KSh 1,500 each · Mother KSh 500"
    );
    expect(getSharePriceLine(pkg({}))).toBeNull();
  });

  it("labels category, group size and tagline", () => {
    expect(getServiceCategoryLabel(largeParty)).toBe("Bridal party");
    expect(getServiceCategoryLabel(brideOnly)).toBe("Bridal");
    expect(getServiceCategoryLabel(regular)).toBe("Makeup");
    expect(getGroupSizeLabel(largeParty)).toBe("5–15 bridesmaids");
    expect(getGroupSizeLabel(pkg({ max_maids: 5 }))).toBe("Up to 5 bridesmaids");
    expect(getGroupSizeLabel(regular)).toBeNull();
    expect(getServiceTagline(largeParty)).toBe("Bridal makeup for 5–15 bridesmaids");
    expect(getServiceTagline(brideOnly)).toBe("Bridal makeup for the bride");
    expect(getServiceTagline(regular)).toBe("Makeup for any occasion");
  });

  it("summarizes starting prices from bride and per-person prices", () => {
    expect(summarizeStartingPrices([largeParty, brideOnly, regular])).toEqual({
      bridalFrom: 2500,
      makeupFrom: 1500,
    });
    expect(summarizeStartingPrices([])).toEqual({ bridalFrom: null, makeupFrom: null });
  });

  it("does not show duration in package features", () => {
    expect(getPackageFeatures(largeParty).join(" ")).not.toMatch(/duration|hour|min/i);
  });
});
