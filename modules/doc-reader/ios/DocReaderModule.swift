import ExpoModulesCore
import PDFKit
import UIKit
import Vision

public class DocReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DocReader")

    // Text rows from a photo, top to bottom. Pieces on the same row are joined with spaces.
    AsyncFunction("readImage") { (uri: String) throws -> [String] in
      let url = DocReaderModule.fileURL(uri)
      guard let image = UIImage(contentsOfFile: url.path) else {
        throw Exception(name: "DocReader", description: "Could not open that image.")
      }
      return try DocReaderModule.recognize(image)
    }

    // Text rows from the first pages of a PDF. Uses the PDF's own text when it has some,
    // otherwise renders the page and reads it like a photo (scanned PDFs).
    AsyncFunction("readPdf") { (uri: String, maxPages: Int) throws -> [String] in
      let url = DocReaderModule.fileURL(uri)
      guard let document = PDFDocument(url: url) else {
        throw Exception(name: "DocReader", description: "Could not open that PDF.")
      }
      var rows: [String] = []
      let count = min(document.pageCount, max(1, maxPages))
      for index in 0..<count {
        guard let page = document.page(at: index) else { continue }
        let embedded = (page.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if embedded.count > 40 {
          rows.append(contentsOf: embedded.components(separatedBy: .newlines))
        } else {
          let bounds = page.bounds(for: .mediaBox)
          let longest = max(bounds.width, bounds.height, 1)
          let scale = 2200 / longest
          let image = page.thumbnail(of: CGSize(width: bounds.width * scale, height: bounds.height * scale), for: .mediaBox)
          rows.append(contentsOf: try DocReaderModule.recognize(image))
        }
      }
      return rows
        .map { row in row.trimmingCharacters(in: .whitespaces) }
        .filter { row in !row.isEmpty }
    }

    // Draws one PDF page as a JPEG at outUri (longest side maxSide px), so it can be shown offline.
    AsyncFunction("renderPdfPage") { (uri: String, pageIndex: Int, maxSide: Double, outUri: String) throws -> Int in
      let url = DocReaderModule.fileURL(uri)
      guard let document = PDFDocument(url: url), let page = document.page(at: max(0, pageIndex)) else {
        throw Exception(name: "DocReader", description: "Could not open that PDF.")
      }
      let bounds = page.bounds(for: .mediaBox)
      let longest = max(bounds.width, bounds.height, 1)
      let scale = CGFloat(maxSide) / longest
      let image = page.thumbnail(of: CGSize(width: bounds.width * scale, height: bounds.height * scale), for: .mediaBox)
      guard let data = image.jpegData(compressionQuality: 0.85) else {
        throw Exception(name: "DocReader", description: "Could not draw that page.")
      }
      try data.write(to: DocReaderModule.fileURL(outUri))
      return document.pageCount
    }
  }

  static func fileURL(_ uri: String) -> URL {
    if uri.hasPrefix("file:"), let url = URL(string: uri) {
      return url
    }
    return URL(fileURLWithPath: uri)
  }

  static func recognize(_ image: UIImage) throws -> [String] {
    guard let cgImage = image.cgImage else {
      throw Exception(name: "DocReader", description: "Could not read that image.")
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    let handler = VNImageRequestHandler(cgImage: cgImage, orientation: orientation(image.imageOrientation), options: [:])
    try handler.perform([request])
    let observations: [VNRecognizedTextObservation] = request.results ?? []

    // Group pieces whose vertical centers line up into one row, so "Expires:" and its date stay together.
    let byHeight = observations.sorted { first, second in first.boundingBox.midY > second.boundingBox.midY }
    var rows: [[VNRecognizedTextObservation]] = []
    for observation in byHeight {
      if let anchor = rows.last?.first,
         abs(anchor.boundingBox.midY - observation.boundingBox.midY) < max(anchor.boundingBox.height, observation.boundingBox.height) * 0.5 {
        rows[rows.count - 1].append(observation)
      } else {
        rows.append([observation])
      }
    }
    return rows.map { row -> String in
      let ordered = row.sorted { first, second in first.boundingBox.minX < second.boundingBox.minX }
      let pieces: [String] = ordered.compactMap { item in item.topCandidates(1).first?.string }
      return pieces.joined(separator: "   ")
    }
  }

  static func orientation(_ value: UIImage.Orientation) -> CGImagePropertyOrientation {
    switch value {
    case .up: return .up
    case .down: return .down
    case .left: return .left
    case .right: return .right
    case .upMirrored: return .upMirrored
    case .downMirrored: return .downMirrored
    case .leftMirrored: return .leftMirrored
    case .rightMirrored: return .rightMirrored
    @unknown default: return .up
    }
  }
}
