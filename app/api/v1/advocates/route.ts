import { NextRequest, NextResponse } from 'next/server';
import { ADVOCATES } from '@/lib/advocates-data';

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const city = (searchParams.get('city') || '').trim().toLowerCase();
  const state = (searchParams.get('state') || '').trim().toLowerCase();
  const practiceArea = (searchParams.get('practiceArea') || '').trim().toLowerCase();
  const language = (searchParams.get('language') || '').trim().toLowerCase();
  const availableOnly = searchParams.get('availableNow') === 'true';

  const rawLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
  const maxItems = Number.isNaN(rawLimit) ? 20 : Math.min(Math.max(rawLimit, 1), 50);

  const filtered = ADVOCATES.filter((adv) => {
    if (availableOnly && !adv.availableNow) return false;
    if (city && !adv.city.toLowerCase().includes(city)) return false;
    if (state && !adv.state.toLowerCase().includes(state)) return false;
    if (
      practiceArea &&
      !adv.practiceAreas.some((p) => p.toLowerCase().includes(practiceArea))
    ) {
      return false;
    }
    if (
      language &&
      !adv.languages.some((l) => l.toLowerCase().includes(language))
    ) {
      return false;
    }
    return true;
  }).slice(0, maxItems);

  return NextResponse.json({
    count: filtered.length,
    advocates: filtered.map((adv) => ({
      id: adv.id,
      fullName: adv.fullName,
      barCouncilId: adv.barCouncilId,
      stateBarCouncil: adv.stateBarCouncil,
      enrolmentYear: adv.enrolmentYear,
      practiceAreas: adv.practiceAreas,
      languages: adv.languages,
      courtsOfPractice: adv.courtsOfPractice,
      city: adv.city,
      state: adv.state,
      availableNow: adv.availableNow,
      consultationModes: adv.consultationModes,
      consultationFeeInr: adv.consultationFeeInr,
      serviceAreaConsent: adv.locationConsent,
      policeStationAreas: adv.locationConsent ? adv.policeStationAreas : [],
    })),
  });
}
