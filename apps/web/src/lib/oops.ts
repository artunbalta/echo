import type { Lang } from './lang';

/** What went wrong, in words that say what to do next. */
const WORDS: Record<string, [string, string]> = {
  offline: ['No answer from Forenod. Are you online?', 'Forenod cevap vermiyor. İnternetin var mı?'],
  not_set_up: ['This isn’t open here yet.', 'Burası henüz açılmadı.'],
  server: ['Something broke on our side. Try once more.', 'Bizim tarafta bir şey bozuldu. Bir daha dene.'],
  invalid: ['Something here isn’t as expected.', 'Burada beklenmedik bir şey var.'],
  not_found: ['There is nothing at this address.', 'Bu adreste bir şey yok.'],
  wrong_origin: ['This has to come from our own page.', 'Bunun kendi sayfamızdan gelmesi gerekiyor.'],
  sign_in: ['Sign in first.', 'Önce giriş yap.'],
  sign_in_again: ['Sign in once more to do this.', 'Bunun için bir kez daha giriş yap.'],
  slow_down: ['Too many tries. Wait a little.', 'Çok fazla deneme oldu. Biraz bekle.'],
  no_code: [
    'New accounts open a few at a time, and this address isn’t in yet. Leave it on the list and we’ll write.',
    'Yeni hesaplar azar azar açılıyor, bu adrese daha sıra gelmedi. Listeye bırak, yazalım.',
  ],
  code_used: ['This code has been used, or isn’t one of ours.', 'Bu kod kullanılmış ya da bizim değil.'],
  link_expired: [
    'This link has been used, or is too old. Ask for a new one.',
    'Bu bağlantı kullanılmış ya da eskimiş. Yenisini iste.',
  ],
  code_unknown: [
    'That code isn’t waiting any more. Run forenod login for a new one.',
    'Bu kod artık beklemiyor. Yenisi için forenod login çalıştır.',
  ],
  challenge_expired: ['That took too long. Try once more.', 'Çok uzun sürdü. Bir daha dene.'],
  passkey_failed: ['The passkey could not be checked.', 'Geçiş anahtarı doğrulanamadı.'],
  passkey_unknown: [
    'This passkey isn’t known here. Use your email once, then add it again.',
    'Bu geçiş anahtarı burada tanınmıyor. Bir kez e-postanla gir, sonra yeniden ekle.',
  ],
  github: [
    'GitHub did not confirm the sign-in. Try once more, or use your email.',
    'GitHub girişi onaylamadı. Bir daha dene ya da e-postanı kullan.',
  ],
  github_failed: [
    'GitHub did not confirm the sign-in. Try once more, or use your email.',
    'GitHub girişi onaylamadı. Bir daha dene ya da e-postanı kullan.',
  ],
  github_no_email: [
    'GitHub has no confirmed email address for you. Use an email link instead.',
    'GitHub’da onaylı bir e-postan yok. Bunun yerine e-posta bağlantısı kullan.',
  ],
  github_off: ['GitHub sign-in isn’t set up yet.', 'GitHub ile giriş henüz kurulmadı.'],
  plan: ['This is part of Pro.', 'Bu, Pro’nun bir parçası.'],
  policy: ['Your team does not allow this one.', 'Takımın buna izin vermiyor.'],
  never: [
    'Forenod never automates this. Your agent will always ask.',
    'Forenod bunu asla kendi başına yaptırmaz. Ajanın her zaman sorar.',
  ],
  offer_gone: ['This offer isn’t open any more.', 'Bu teklif artık açık değil.'],
  web_only: ['This can only be done on the website.', 'Bu yalnızca sitede yapılabilir.'],
  seats: [
    'Without a plan a team is up to 3 people. Whoever runs it can take a size on the billing page.',
    'Plansız bir takım en çok 3 kişidir. Takımı yöneten, ödeme sayfasından bir büyüklük seçebilir.',
  ],
  team_full: [
    'A team is up to 75 people here. For more, write to us.',
    'Burada bir takım en çok 75 kişidir. Daha fazlası için bize yaz.',
  ],
  too_small: [
    'More people than that are in your team. Take the next size.',
    'Takımda bundan fazla kişi var. Bir sonraki büyüklüğü al.',
  ],
  trial_used: [
    'A team is tried once. Take the size that fits you.',
    'Bir takım bir kez dener. Sana uyan büyüklüğü seç.',
  ],
  founding_over: [
    'The founding price is for the first five hundred people on the list.',
    'Kurucu fiyatı listedeki ilk beş yüz kişi için.',
  ],
  billing_off: ['Payments aren’t set up yet.', 'Ödemeler henüz kurulmadı.'],
  price_missing: [
    'This price isn’t set up in Stripe yet. Run npm run stripe:setup.',
    'Bu fiyat Stripe’ta henüz kurulu değil. npm run stripe:setup çalıştır.',
  ],
  already: ['You already have Pro.', 'Pro’n zaten var.'],
  already_team: [
    'Your team already has a plan. You can change it below.',
    'Takımının zaten bir planı var. Aşağıdan değiştirebilirsin.',
  ],
  is_team: [
    'A team plan ends by cancelling it. You can take Pro after that.',
    'Takım planı iptal edilerek biter. Pro’yu ondan sonra alabilirsin.',
  ],
  stripe_busy: [
    'Your subscription could not be ended just now, so nothing was deleted. Try again in a minute.',
    'Aboneliğin şu anda bitirilemedi, o yüzden hiçbir şey silinmedi. Bir dakika sonra yeniden dene.',
  ],
  owner_only: ['Only the owner can hand the team over.', 'Takımı yalnız sahibi devredebilir.'],
  team_plan: ['This starts when the team has a plan.', 'Bu, takımın bir planı olunca başlar.'],
  pilot: ['While your sealed study runs, this stays shut.', 'Mühürlü çalışman sürerken burası kapalı.'],
  bad_handle: [
    'Two to 24 small letters, digits or dashes, starting with a letter.',
    '2 ile 24 arası küçük harf, rakam ya da tire. Harfle başlasın.',
  ],
  handle_taken: ['Somebody else here goes by that name.', 'Burada başkası bu adla anılıyor.'],
  nobody_named: [
    'Choose whose agents may ask, or let the whole team.',
    'Kimlerin ajanı sorabilsin, seç. Ya da bütün takıma izin ver.',
  ],
  not_in_team: [
    'One of them is no longer in your team. Open the page again.',
    'Seçtiklerinden biri artık takımında değil. Sayfayı yeniden aç.',
  ],
  already_lent: ['It is lent already.', 'Zaten ödünç verdin.'],
  no_loan: ['Your echo isn’t lent any more.', 'Yankın artık ödünçte değil.'],
  yes_needed: [
    'This lends it wider, so it needs your yes again.',
    'Bu onu genişletiyor, yeniden evet demen gerek.',
  ],
  echo_over: [
    'Your echo is no longer lent, so nobody waits for this one.',
    'Yankın artık ödünçte değil, bunu bekleyen kimse yok.',
  ],
  answered: ['You have settled this one already.', 'Buna zaten karar verdin.'],
  no_question: ['This question isn’t here any more.', 'Bu soru artık burada değil.'],
  not_shared: [
    'This person has not let admins see their decisions.',
    'Bu kişi yöneticilerin kararlarını görmesine izin vermemiş.',
  ],
  no_member: ['This person isn’t in the team any more.', 'Bu kişi artık takımda değil.'],
  no_customer: ['There is no subscription to manage.', 'Yönetilecek bir abonelik yok.'],
  in_team: ['You are already in a team.', 'Zaten bir takımdasın.'],
  no_team: ['You aren’t in a team yet.', 'Henüz bir takımda değilsin.'],
  owner: ['The owner stays. Hand the team over first.', 'Takımın sahibi kalır. Önce takımı devret.'],
  admin_only: ['Only an admin can do this.', 'Bunu yalnız bir yönetici yapabilir.'],
  invite_gone: ['This invitation has been used, or is too old.', 'Bu davet kullanılmış ya da eskimiş.'],
  no_session: ['This game has ended. Start a new one.', 'Bu oyun bitmiş. Yenisini başlat.'],
  nothing_unasked: [
    'Your agent has done nothing new without asking.',
    'Ajanın sormadan yeni bir şey yapmamış.',
  ],
  nothing_left: [
    'Every question is answered. New ones come, and your agent brings some too.',
    'Bütün sorular cevaplandı. Yenileri gelir, ajanın da getirir.',
  ],
  not_waiting: ['This choice was already made.', 'Bu seçim zaten yapılmış.'],
  too_few: ['Play at least six scenes first.', 'Önce en az altı sahne oyna.'],
  done: ['Somebody has already played this one.', 'Bunu birisi zaten oynadı.'],
  no_duel: ['This duel isn’t here any more.', 'Bu düello artık burada değil.'],
  no_share: ['This result isn’t here any more.', 'Bu sonuç artık burada değil.'],
};
export function oops(code: string | undefined, lang: Lang, fallback?: string): string {
  const w = WORDS[code ?? 'server'];
  return w ? w[lang === 'tr' ? 1 : 0] : fallback || WORDS.server![lang === 'tr' ? 1 : 0];
}
