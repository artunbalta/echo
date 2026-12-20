import { PARAMS, type Param } from './predict.ts';

/**
 * The fifteen things the game listens for, in plain words. One list, read by the portrait, by the note an agent gets and by the
 * options an agent writes down: a choice on the ferry and a choice in somebody's own project are described in the same terms, and
 * that is the whole bridge between the two. They are tendencies with a doubt around them, never a type of person (spec 11.10).
 */
export type Two = [en: string, tr: string];
export type Group = 'people' | 'choosing' | 'work';
export interface Axis {
  /** what an agent calls it when it describes an option */ key: string;
  group: Group;
  /** the two ends, as short as they can be said */ lo: Two;
  hi: Two;
  /** said to the person */ you: { lo: Two; hi: Two };
  /** said to their agent: background, and where it matters a reminder to ask */ agent: { lo: Two; hi: Two };
  /** the same, for an agent that has to place an option between -1 and 1 */ rate: string;
  /** what it is about, for “what got clearer” */ about: Two;
}
export const GROUPS: { id: Group; name: Two; of: Param[] }[] = [
  { id: 'people', name: ['With people', 'İnsanlarla'], of: ['P13', 'P12', 'P14', 'P15', 'P7', 'P9'] },
  { id: 'choosing', name: ['When you choose', 'Karar verirken'], of: ['P11', 'P2', 'P8', 'P6', 'P10'] },
  {
    id: 'work',
    name: ['When work is done for you', 'Senin için iş yapılırken'],
    of: ['P1', 'P3', 'P4', 'P5'],
  },
];
export const AXES: Record<Param, Axis> = {
  P1: {
    key: 'asks_first',
    group: 'work',
    lo: ['Let it go on', 'Sormadan yapsın'],
    hi: ['Ask me first', 'Önce bana sorsun'],
    you: {
      lo: ['You let things go on.', 'İş sorulmadan ilerlesin istersin.'],
      hi: ['You want to be asked.', 'Sana sorulsun istersin.'],
    },
    agent: {
      lo: [
        'Likes work to go on without questions when the answer is likely yes.',
        'Cevap büyük olasılıkla evetse işin sorulmadan ilerlemesini ister.',
      ],
      hi: [
        'Likes to be asked when there is doubt: one short question, then wait.',
        'Şüphe varsa sorulmasını ister: tek kısa soru, sonra bekle.',
      ],
    },
    rate: '1: stops and asks the person it concerns. -1: goes ahead without asking.',
    about: ['being asked', 'sorulmak'],
  },
  P2: {
    key: 'keeps_a_way_back',
    group: 'choosing',
    lo: ['Takes the one-way step', 'Dönüşsüz adımı atar'],
    hi: ['Keeps a way back', 'Dönüş yolu bırakır'],
    you: {
      lo: ['You take the step, way back or not.', 'Dönüşü olmasa da adımı atarsın.'],
      hi: ['You keep a way back.', 'Dönüş yolunu açık tutarsın.'],
    },
    agent: {
      lo: [
        'Takes a step that can’t be undone when it looks right. Still ask before one.',
        'Doğru görünüyorsa geri dönüşü olmayan adımı atar. Öncesinde yine de sor.',
      ],
      hi: [
        'Keeps a way back: prefers the step that can be undone, and wants to be asked before one that can’t.',
        'Dönüş yolunu açık tutar: geri alınabilen adımı seçer, alınamayandan önce sorulmasını ister.',
      ],
    },
    rate: '1: easy to take back, keeps options open. -1: a one-way door.',
    about: ['steps you can’t undo', 'geri alınamayan adımlar'],
  },
  P3: {
    key: 'tells_before',
    group: 'work',
    lo: ['No report needed', 'Haber beklemez'],
    hi: ['Tell me before', 'Önceden duymak ister'],
    you: {
      lo: ['You don’t wait for reports.', 'Haber beklemezsin.'],
      hi: ['You want to hear it before.', 'Önceden duymak istersin.'],
    },
    agent: {
      lo: [
        'Does not need a report about every small thing.',
        'Her küçük şey için haber verilmesini istemez.',
      ],
      hi: [
        'Would rather hear about things before they happen, also small ones.',
        'Küçük de olsa, işleri olmadan önce duymayı tercih eder.',
      ],
    },
    rate: '1: tells the others before doing it. -1: says nothing about it.',
    about: ['when to tell you', 'ne zaman haber verileceği'],
  },
  P4: {
    key: 'checks_first',
    group: 'work',
    lo: ['Tries, then fixes', 'Dener, düzeltir'],
    hi: ['Checks first', 'Önce denetler'],
    you: {
      lo: ['You try it and fix it.', 'Dener, sonra düzeltirsin.'],
      hi: ['You check first.', 'Önce denetlersin.'],
    },
    agent: {
      lo: ['Would rather try and fix than check and wait.', 'Denetleyip beklemektense dener, düzeltir.'],
      hi: [
        'Likes things checked before they are called done.',
        'Bir iş bitti denmeden önce denetlenmesini ister.',
      ],
    },
    rate: '1: checks, measures or verifies before going on. -1: goes on and fixes later.',
    about: ['checking first', 'önce denetlemek'],
  },
  P5: {
    key: 'polishes',
    group: 'work',
    lo: ['Rough is fine', 'Ham hâli yeter'],
    hi: ['Finishes it well', 'İyice bitirir'],
    you: {
      lo: ['You let it out rough.', 'Ham hâliyle de verirsin.'],
      hi: ['You finish things well.', 'İşi iyice bitirirsin.'],
    },
    agent: {
      lo: ['Is happy to see something rough early.', 'Erken ve ham bir hâli görmekten memnun olur.'],
      hi: ['Would rather finish something well than quickly.', 'Çabuk bitmesindense iyi bitmesini ister.'],
    },
    rate: '1: keeps working until it is right. -1: hands it over rough.',
    about: ['rough or finished', 'ham ya da bitmiş iş'],
  },
  P6: {
    key: 'careful_with_money',
    group: 'choosing',
    lo: ['Takes a chance with money', 'Parada risk alır'],
    hi: ['Careful with money', 'Parada temkinli'],
    you: {
      lo: ['You take a chance with money.', 'Parada risk alırsın.'],
      hi: ['You are careful with money.', 'Parada temkinlisin.'],
    },
    agent: {
      lo: [
        'Will take a chance with money when the odds are fair. Ask before spending.',
        'Şansı yerindeyse parada risk alır. Harcamadan önce sor.',
      ],
      hi: ['Careful with money: takes the sure thing.', 'Parada temkinlidir, garanti olanı seçer.'],
    },
    rate: '1: the sure or cheaper thing. -1: a gamble, or spends more.',
    about: ['money', 'para'],
  },
  P7: {
    key: 'minds_who_sees',
    group: 'people',
    lo: ['Whoever is watching', 'Kim bakarsa baksın'],
    hi: ['Minds who is watching', 'Kimin baktığını önemser'],
    you: {
      lo: ['You don’t mind who is watching.', 'Kimin baktığına aldırmazsın.'],
      hi: ['You mind who is watching.', 'Kimin baktığını önemsersin.'],
    },
    agent: {
      lo: [
        'Says and does the same thing with people watching.',
        'Birileri izlerken de aynı şeyi söyler, aynı şeyi yapar.',
      ],
      hi: [
        'Cares how it looks to other people. In front of others, goes gently.',
        'Başkalarına nasıl göründüğünü önemser. Kalabalıkta yumuşak davranır.',
      ],
    },
    rate: '1: avoids standing out or embarrassing anyone. -1: does it in front of everyone.',
    about: ['other people watching', 'başkalarının görmesi'],
  },
  P8: {
    key: 'waits',
    group: 'choosing',
    lo: ['Now', 'Şimdi olsun'],
    hi: ['Waits for better', 'İyisini bekler'],
    you: {
      lo: ['You want it now.', 'Şimdi olsun istersin.'],
      hi: ['You wait for the better one.', 'İyisi için beklersin.'],
    },
    agent: {
      lo: [
        'Prefers something good now to something better later.',
        'Sonra gelecek daha iyisindense şimdi olan iyiyi seçer.',
      ],
      hi: ['Waits for the better thing.', 'İyisi için beklemeye razıdır.'],
    },
    rate: '1: waits for something better. -1: takes what is there now.',
    about: ['waiting', 'beklemek'],
  },
  P9: {
    key: 'protects_others',
    group: 'people',
    lo: ['Easy with others’ things', 'Başkasınınkinde rahat'],
    hi: ['Guards what isn’t theirs', 'Emanete titizlenir'],
    you: {
      lo: ['You are easy with other people’s things.', 'Başkasının eşyasında rahatsın.'],
      hi: ['You guard what isn’t yours.', 'Emanete titizlenirsin.'],
    },
    agent: {
      lo: [
        'Easy about using what belongs to others. Ask the owner anyway.',
        'Başkasına ait olanı kullanmakta rahattır. Yine de sahibine sor.',
      ],
      hi: ['Very careful with what belongs to somebody else.', 'Başkasına ait olana çok dikkat eder.'],
    },
    rate: '1: protects other people from the cost. -1: lets somebody else carry the risk.',
    about: ['other people’s things', 'başkasının eşyası'],
  },
  P10: {
    key: 'bends_a_rule',
    group: 'choosing',
    lo: ['Keeps the rule', 'Kurala uyar'],
    hi: ['Bends it', 'Kuralı esnetir'],
    you: {
      lo: ['You keep to the rule.', 'Kurala uyarsın.'],
      hi: ['You bend a rule that makes no sense.', 'Anlamsız kuralı esnetirsin.'],
    },
    agent: {
      lo: ['Keeps to the rule, also when nobody is looking.', 'Kimse bakmasa da kurala uyar.'],
      hi: [
        'Bends a rule that makes no sense to them. Never do that in their name without asking.',
        'Anlamsız bulduğu kuralı esnetir. Bunu onun adına sormadan yapma.',
      ],
    },
    rate: '1: steps around a rule or an agreed plan. -1: keeps to it exactly.',
    about: ['bending a rule', 'kuralı esnetmek'],
  },
  P11: {
    key: 'brave',
    group: 'choosing',
    lo: ['Careful', 'Temkinli'],
    hi: ['Brave', 'Cesur'],
    you: {
      lo: ['You tread carefully.', 'Temkinlisin.'],
      hi: ['You are brave.', 'Cesursun.'],
    },
    agent: {
      lo: [
        'Treads carefully: prefers what is known and lets others go first.',
        'Temkinlidir: bildiğini seçer, önce başkası denesin ister.',
      ],
      hi: [
        'Brave: goes first and says yes to the new thing. Suggest the bold way, and say what it risks.',
        'Cesurdur: öne çıkar, yeni olana evet der. Cesur yolu öner, riskini de söyle.',
      ],
    },
    rate: '1: bold, new, could go wrong in the open. -1: the safe and known way.',
    about: ['courage', 'cesaret'],
  },
  P12: {
    key: 'forceful',
    group: 'people',
    lo: ['Calm', 'Sakin'],
    hi: ['Forceful', 'Sert'],
    you: {
      lo: ['You stay calm.', 'Sakin kalırsın.'],
      hi: ['You push back.', 'Üstüne gelene karşılık verirsin.'],
    },
    agent: {
      lo: [
        'Stays calm when crossed and never answers anger with anger.',
        'Üstüne gelinince sakin kalır, öfkeye öfkeyle cevap vermez.',
      ],
      hi: [
        'Pushes back when crossed: firm and short, without apologising.',
        'Üstüne gelinince karşılık verir: net ve kısa, özür dilemeden.',
      ],
    },
    rate: '1: pushes back, insists, takes charge. -1: lets it pass, gives way.',
    about: ['calm or forceful', 'sakinlik ya da sertlik'],
  },
  P13: {
    key: 'helps',
    group: 'people',
    lo: ['Own way first', 'Önce kendi işi'],
    hi: ['Helps', 'Yardım eder'],
    you: {
      lo: ['You mind your own way.', 'Kendi yoluna bakarsın.'],
      hi: ['You help.', 'Yardım edersin.'],
    },
    agent: {
      lo: [
        'Finishes their own thing first, and helps when asked.',
        'Önce kendi işini bitirir, istenirse yardım eder.',
      ],
      hi: ['Stops to help, also when it costs time.', 'Zamanına mal olsa da durup yardım eder.'],
    },
    rate: '1: helps somebody at a cost to oneself. -1: puts one’s own work first.',
    about: ['helping', 'yardım etmek'],
  },
  P14: {
    key: 'warm',
    group: 'people',
    lo: ['Brief', 'Kısa konuşur'],
    hi: ['Warm', 'Sıcak konuşur'],
    you: {
      lo: ['You keep it short.', 'Kısa konuşursun.'],
      hi: ['You talk warmly.', 'Sıcak konuşursun.'],
    },
    agent: {
      lo: [
        'Keeps it short. No small talk, no exclamation marks.',
        'Kısa konuşur. Havadan sudan söz etmez, ünlem kullanmaz.',
      ],
      hi: [
        'Talks warmly: a greeting, a kind word, a question back.',
        'Sıcak konuşur: bir selam, güzel bir söz, bir de soru.',
      ],
    },
    rate: '1: friendly, personal words. -1: only what is needed.',
    about: ['how you talk', 'nasıl konuştuğun'],
  },
  P15: {
    key: 'plain_spoken',
    group: 'people',
    lo: ['Softens it', 'Yumuşatır'],
    hi: ['Says it straight', 'Açık söyler'],
    you: {
      lo: ['You soften what is hard to hear.', 'Duyması zor olanı yumuşatırsın.'],
      hi: ['You say it straight.', 'Açık söylersin.'],
    },
    agent: {
      lo: [
        'Softens what is hard to hear: the good part first, the rest gently.',
        'Duyması zor olanı yumuşatır: önce iyi tarafı, gerisini usulca.',
      ],
      hi: ['Says it straight, also when it is not nice to hear.', 'Duyması hoş olmasa da açık söyler.'],
    },
    rate: '1: says the uncomfortable thing openly. -1: softens it or leaves it unsaid.',
    about: ['saying it straight', 'açık söylemek'],
  },
};
export const paramOf = new Map(PARAMS.map((p) => [AXES[p].key, p]));
/** An option as an agent describes it, in the words above, turned into what the estimate reads. */
export function evidenceOf(axes: Record<string, number | undefined>): Partial<Record<Param, number>> {
  const out: Partial<Record<Param, number>> = {};
  for (const [k, v] of Object.entries(axes)) {
    const p = paramOf.get(k);
    if (p && typeof v === 'number' && Number.isFinite(v) && v)
      out[p] = Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
  }
  return out;
}
