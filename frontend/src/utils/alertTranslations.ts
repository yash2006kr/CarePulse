export type AlertLanguage = 'English' | 'Hindi' | 'Kannada'

export interface PatientAlertUiStrings {
  panelTitle: string
  panelSubtitle: string
  allNormalTitle: string
  allNormalDesc: string
  acknowledgedBy: (name: string) => string
  openedLabel: string
  ruleLabel: string
}

const UI_STRINGS: Record<AlertLanguage, PatientAlertUiStrings> = {
  English: {
    panelTitle: 'Alert Episode Status',
    panelSubtitle: 'Automated clinical rule evaluation & nurse response state.',
    allNormalTitle: 'All Respiratory Metrics Normal',
    allNormalDesc:
      'Press START RESPIRATORY SIMULATION to run automated Normal -> Warning -> Critical monitoring.',
    acknowledgedBy: (name) => `Nurse Response: Acknowledged by ${name}`,
    openedLabel: 'Opened',
    ruleLabel: 'Rule',
  },
  Hindi: {
    panelTitle: 'अलर्ट एपिसोड स्थिति (Alert Episode)',
    panelSubtitle: 'स्वचालित श्वसन नियम जांच और नर्स प्रतिक्रिया स्थिति।',
    allNormalTitle: 'सभी श्वसन पैरामीटर सामान्य हैं',
    allNormalDesc:
      'सामान्य -> चेतावनी -> गंभीर निगरानी देखने के लिए START RESPIRATORY SIMULATION दबाएं।',
    acknowledgedBy: (name) => `नर्स प्रतिक्रिया: ${name} द्वारा स्वीकार किया गया`,
    openedLabel: 'समय',
    ruleLabel: 'नियम',
  },
  Kannada: {
    panelTitle: 'ಎಚ್ಚರಿಕೆ ಹಂತದ ಸ್ಥಿತಿ (Alert Episode)',
    panelSubtitle: 'ಸ್ವಯಂಚಾಲಿತ ಉಸಿರಾಟದ ನಿಯಮ ಮೌಲ್ಯಮಾಪನ ಮತ್ತು ನರ್ಸ್ ಪ್ರತಿಕ್ರಿಯೆ.',
    allNormalTitle: 'ಎಲ್ಲಾ ಉಸಿರಾಟದ ಮಾಪನಗಳು ಸಾಮಾನ್ಯವಾಗಿವೆ',
    allNormalDesc:
      'ಸಾಮಾನ್ಯ -> ಎಚ್ಚರಿಕೆ -> ಗಂಭೀರ ಮೇಲ್ವಿಚಾರಣೆಗಾಗಿ START RESPIRATORY SIMULATION ಒತ್ತಿರಿ.',
    acknowledgedBy: (name) => `ನರ್ಸ್ ಪ್ರತಿಕ್ರಿಯೆ: ${name} ಅವರಿಂದ ಸ್ವೀಕರಿಸಲಾಗಿದೆ`,
    openedLabel: 'ಸಮಯ',
    ruleLabel: 'ನಿಯಮ',
  },
}

export function getPatientAlertUiStrings(lang: AlertLanguage): PatientAlertUiStrings {
  return UI_STRINGS[lang] || UI_STRINGS.English
}

export function localizeAlertReason(reason: string, lang: AlertLanguage): string {
  if (lang === 'English' || !reason) return reason

  const detailsMatch = /\(([^)]+)\)\s*$/.exec(reason)
  const snapshotSuffix = detailsMatch ? ` (${detailsMatch[1]})` : ''

  if (lang === 'Hindi') {
    if (reason.includes('CRITICAL RESPIRATORY ALERT')) {
      return `गंभीर श्वसन अलर्ट — स्वचालित रूप से उत्पन्न: ऑक्सीजन स्तर (SpO₂) और श्वसन दर निर्धारित सुरक्षित सीमा से बाहर हैं${snapshotSuffix}`
    }
    if (reason.includes('Respiratory Warning')) {
      return `श्वसन चेतावनी (सिमुलेटेड): प्रारंभिक असामान्य संकेत मिले हैं, निगरानी जारी है${snapshotSuffix}`
    }
    if (reason.includes('returned to normal')) {
      return 'सभी पैरामीटर सामान्य श्रेणी में लौट आए हैं; अलर्ट समाप्त।'
    }
  }

  if (lang === 'Kannada') {
    if (reason.includes('CRITICAL RESPIRATORY ALERT')) {
      return `ಗಂಭೀರ ಉಸಿರಾಟದ ಎಚ್ಚರಿಕೆ — ಸ್ವಯಂಚಾಲಿತವಾಗಿ ರಚಿಸಲಾಗಿದೆ: ಆಮ್ಲಜನಕ ಮಟ್ಟ (SpO₂) ಮತ್ತು ಉಸಿರಾಟದ ವೇಗ ಮಿತಿಯನ್ನು ಮೀರಿದೆ${snapshotSuffix}`
    }
    if (reason.includes('Respiratory Warning')) {
      return `ಉಸಿರಾಟದ ಎಚ್ಚರಿಕೆ (ಸಿಮ್ಯುಲೇಟೆಡ್): ಆರಂಭಿಕ ಬದಲಾವಣೆ ಕಂಡುಬಂದಿದೆ, ಮೇಲ್ವಿಚಾರಣೆ ಮುಂದುವರೆದಿದೆ${snapshotSuffix}`
    }
    if (reason.includes('returned to normal')) {
      return 'ಎಲ್ಲಾ ಮಾಪನಗಳು ಸಾಮಾನ್ಯ ಸ್ಥಿತಿಗೆ ಮರಳಿವೆ; ಎಚ್ಚರಿಕೆ ಮುಕ್ತಾಯಗೊಂಡಿದೆ.'
    }
  }

  return reason
}

export function localizeNotificationText(
  title: string,
  description: string,
  lang: AlertLanguage,
): { title: string; description: string } {
  if (lang === 'English') return { title, description }

  if (lang === 'Hindi') {
    if (title.includes('CRITICAL RESPIRATORY ALERT')) {
      return {
        title: 'गंभीर श्वसन अलर्ट — स्वचालित रूप से उत्पन्न',
        description: `गंभीर श्वसन संकेत पाए गए (${description})`,
      }
    }
    if (title.startsWith('Respiratory Warning')) {
      return {
        title: 'श्वसन चेतावनी — ध्यान आवश्यक',
        description: `प्रारंभिक श्वसन बदलाव दर्ज (${description})`,
      }
    }
    if (title.startsWith('Alert Acknowledged')) {
      return {
        title: 'अलर्ट स्वीकार किया गया',
        description: `नर्सिंग टीम ने आपके श्वसन अलर्ट की समीक्षा की (${description})`,
      }
    }
    if (title.includes('CarePulse Monitoring Ready')) {
      return {
        title: 'केयरपल्स निगरानी तैयार है',
        description: 'स्वचालित श्वसन अलर्ट और सूचना प्रणाली सक्रिय है।',
      }
    }
  }

  if (lang === 'Kannada') {
    if (title.includes('CRITICAL RESPIRATORY ALERT')) {
      return {
        title: 'ಗಂಭೀರ ಉಸಿರಾಟದ ಎಚ್ಚರಿಕೆ — ಸ್ವಯಂಚಾಲಿತವಾಗಿ ರಚಿಸಲಾಗಿದೆ',
        description: `ಗಂಭೀರ ಉಸಿರಾಟದ ಬದಲಾವಣೆಗಳು ದಾಖಲಾಗಿವೆ (${description})`,
      }
    }
    if (title.startsWith('Respiratory Warning')) {
      return {
        title: 'ಉಸಿರಾಟದ ಎಚ್ಚರಿಕೆ — ಗಮನ ಅಗತ್ಯ',
        description: `ಆರಂಭಿಕ ಉಸಿರಾಟದ ಎಚ್ಚರಿಕೆ ದಾಖಲಾಗಿದೆ (${description})`,
      }
    }
    if (title.startsWith('Alert Acknowledged')) {
      return {
        title: 'ಎಚ್ಚರಿಕೆ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
        description: `ನರ್ಸಿಂಗ್ ತಂಡವು ನಿಮ್ಮ ಎಚ್ಚರಿಕೆಯನ್ನು ಪರಿಶೀಲಿಸಿದೆ (${description})`,
      }
    }
    if (title.includes('CarePulse Monitoring Ready')) {
      return {
        title: 'ಕೇರ್‌ಪಲ್ಸ್ ಮೇಲ್ವಿಚಾರಣೆ ಸಿದ್ಧವಾಗಿದೆ',
        description: 'ಸ್ವಯಂಚಾಲಿತ ಉಸಿರಾಟದ ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಸೂಚನೆಗಳು ಸಕ್ರಿಯವಾಗಿವೆ.',
      }
    }
  }

  return { title, description }
}
