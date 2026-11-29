Pod::Spec.new do |s|
  s.name           = 'DocReader'
  s.version        = '1.0.0'
  s.summary        = 'Reads text from photos and PDFs on the device'
  s.description    = 'On-device text recognition with Apple Vision and PDFKit'
  s.author         = 'Permit Tracker'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = "**/*.{h,m,mm,swift}"
end
